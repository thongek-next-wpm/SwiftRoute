import crypto from 'node:crypto';
import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { calculateShippingFee, generateTrackingNumber, ZONES } from '../utils/pricing.js';
import { getLineConfigStatus, sendLineNotification, verifyLineSignature } from '../services/lineNotify.js';
import { getStorageConfigStatus } from '../services/storage.js';
import { getMapsConfigStatus } from '../services/maps.js';
import { dispatchWebhookEvent } from '../services/webhooks.js';

function hashApiKey(rawKey) {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}

export function createIntegrationsRouter(db) {
  const router = Router();

  // Integration health & configuration overview (Admin)
  router.get('/status', requireAuth, requireRole('admin'), (_req, res) => {
    res.json({
      database: {
        active_client: process.env.DB_CLIENT || 'sqlite',
        postgis_schema_ready: true,
        postgres_configured: Boolean(process.env.DATABASE_URL),
      },
      line_messaging: getLineConfigStatus(),
      cloud_storage: getStorageConfigStatus(),
      google_maps: getMapsConfigStatus(),
    });
  });

  // Test LINE Messaging API notification (#7)
  router.post('/line/test', requireAuth, requireRole('admin'), async (req, res) => {
    const { tracking_number, message } = req.body ?? {};
    const order = tracking_number
      ? db.prepare('SELECT id, tracking_number, receiver_phone FROM orders WHERE UPPER(tracking_number) = ?').get(String(tracking_number).toUpperCase())
      : db.prepare('SELECT id, tracking_number, receiver_phone FROM orders ORDER BY id DESC LIMIT 1').get();

    if (!order) {
      res.status(404).json({ error: 'ไม่พบออเดอร์สำหรับทดสอบส่งแจ้งเตือน' });
      return;
    }

    const result = await sendLineNotification(db, {
      orderId: order.id,
      recipient: order.receiver_phone,
      message: message || `[ทดสอบ LINE OA] พัสดุ ${order.tracking_number} พร้อมจัดส่งโดย SwiftRoute`,
    });
    res.json({ result });
  });

  // LINE Messaging API Inbound Webhook (#7) — customers can chat a tracking number to check status
  router.post('/webhooks/line', (req, res) => {
    const rawBody = JSON.stringify(req.body ?? {});
    const sig = req.headers['x-line-signature'];
    if (process.env.LINE_CHANNEL_SECRET && !verifyLineSignature(rawBody, String(sig || ''))) {
      res.status(401).json({ error: 'Invalid LINE signature' });
      return;
    }

    const events = Array.isArray(req.body?.events) ? req.body.events : [];
    const replies = [];
    for (const ev of events) {
      const text = String(ev?.message?.text || '').trim().toUpperCase();
      if (text.startsWith('SR-')) {
        const order = db.prepare('SELECT tracking_number, status, receiver_name FROM orders WHERE UPPER(tracking_number) = ?').get(text);
        replies.push({
          tracking_number: text,
          reply: order
            ? `พัสดุ ${order.tracking_number} (${order.receiver_name}) สถานะปัจจุบัน: ${order.status}`
            : `ไม่พบข้อมูลพัสดุ ${text}`,
        });
      }
    }
    res.json({ received: events.length, replies });
  });

  // --- API Keys Management (#13) ---
  router.get('/api-keys', requireAuth, requireRole('admin'), (_req, res) => {
    const keys = db
      .prepare('SELECT id, name, key_prefix, is_active, created_at FROM api_keys ORDER BY id DESC')
      .all();
    res.json({ api_keys: keys });
  });

  router.post('/api-keys', requireAuth, requireRole('admin'), (req, res) => {
    const { name } = req.body ?? {};
    if (!name || !String(name).trim()) {
      res.status(400).json({ error: 'กรุณาระบุชื่อ API Key (เช่น ERP ร้านค้า A)' });
      return;
    }

    const rawKey = `sr_live_${crypto.randomBytes(20).toString('hex')}`;
    const prefix = rawKey.slice(0, 14);
    const keyHash = hashApiKey(rawKey);

    const result = db
      .prepare('INSERT INTO api_keys (name, key_prefix, key_hash, is_active) VALUES (?, ?, ?, 1)')
      .run(String(name).trim(), prefix, keyHash);

    const created = db
      .prepare('SELECT id, name, key_prefix, is_active, created_at FROM api_keys WHERE id = ?')
      .get(Number(result.lastInsertRowid));

    res.status(201).json({ api_key: created, plain_key: rawKey });
  });

  router.patch('/api-keys/:id', requireAuth, requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    const { is_active } = req.body ?? {};
    const result = db.prepare('UPDATE api_keys SET is_active = ? WHERE id = ?').run(is_active ? 1 : 0, id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'ไม่พบ API Key' });
      return;
    }
    res.json({ success: true, id, is_active: is_active ? 1 : 0 });
  });

  // --- Outbound Webhooks Management (#13) ---
  router.get('/webhooks', requireAuth, requireRole('admin'), (_req, res) => {
    const webhooks = db
      .prepare('SELECT id, name, target_url, events, is_active, last_status, created_at FROM webhooks ORDER BY id DESC')
      .all();
    res.json({ webhooks });
  });

  router.post('/webhooks', requireAuth, requireRole('admin'), (req, res) => {
    const { name, target_url, events } = req.body ?? {};
    if (!name || !target_url) {
      res.status(400).json({ error: 'กรุณาระบุชื่อและ Target URL ของ Webhook' });
      return;
    }
    const secret = `whsec_${crypto.randomBytes(16).toString('hex')}`;
    const eventList =
      Array.isArray(events) && events.length > 0
        ? events.join(',')
        : 'order.created,order.out_for_delivery,order.delivered,order.failed';

    const result = db
      .prepare('INSERT INTO webhooks (name, target_url, secret, events, is_active) VALUES (?, ?, ?, ?, 1)')
      .run(String(name).trim(), String(target_url).trim(), secret, eventList);

    const created = db
      .prepare('SELECT id, name, target_url, secret, events, is_active, last_status, created_at FROM webhooks WHERE id = ?')
      .get(Number(result.lastInsertRowid));

    res.status(201).json({ webhook: created });
  });

  router.delete('/webhooks/:id', requireAuth, requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    const result = db.prepare('DELETE FROM webhooks WHERE id = ?').run(id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'ไม่พบ Webhook' });
      return;
    }
    res.json({ success: true });
  });

  router.post('/webhooks/:id/test', requireAuth, requireRole('admin'), async (req, res) => {
    const results = await dispatchWebhookEvent(db, 'order.created', {
      test: true,
      tracking_number: 'SR-TEST-0001',
      status: 'created',
    });
    res.json({ results });
  });

  return router;
}

/**
 * External Open API (/api/v1/*) authenticated via X-API-Key header (#13)
 */
export function createOpenApiRouter(db) {
  const router = Router();

  router.use((req, res, next) => {
    const rawKey = String(req.headers['x-api-key'] || '').trim();
    if (!rawKey) {
      res.status(401).json({ error: 'Missing X-API-Key header' });
      return;
    }
    const keyRecord = db
      .prepare('SELECT id, name FROM api_keys WHERE key_hash = ? AND is_active = 1')
      .get(hashApiKey(rawKey));
    if (!keyRecord) {
      res.status(401).json({ error: 'Invalid or revoked API key' });
      return;
    }
    req.apiClient = keyRecord;
    next();
  });

  router.post('/orders', async (req, res) => {
    const {
      sender_name,
      sender_phone = '-',
      sender_address = '-',
      receiver_name,
      receiver_phone = '-',
      receiver_address,
      zone_code = 'BKK-C',
      weight_kg = 1,
      volume_cm3 = 2000,
      cod_amount = 0,
    } = req.body ?? {};

    if (!receiver_name || !receiver_address) {
      res.status(400).json({ error: 'receiver_name and receiver_address are required' });
      return;
    }

    const zone = ZONES[String(zone_code)] ?? ZONES['BKK-C'];
    const fee = calculateShippingFee({
      weightKg: Number(weight_kg),
      volumeCm3: Number(volume_cm3),
      zoneCode: zone.code,
      codAmount: Number(cod_amount),
    });
    const trackingNumber = generateTrackingNumber();
    const lat = zone.centerLat + (Math.random() - 0.5) * 0.03;
    const lng = zone.centerLng + (Math.random() - 0.5) * 0.03;

    const result = db
      .prepare(
        `INSERT INTO orders (
          tracking_number, sender_name, sender_phone, sender_address,
          receiver_name, receiver_phone, receiver_address, receiver_lat, receiver_lng,
          zone_code, weight_kg, volume_cm3, cod_amount, shipping_fee, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'created')`
      )
      .run(
        trackingNumber,
        String(sender_name || req.apiClient.name),
        String(sender_phone),
        String(sender_address),
        String(receiver_name),
        String(receiver_phone),
        String(receiver_address),
        lat,
        lng,
        zone.code,
        Number(weight_kg),
        Number(volume_cm3),
        Number(cod_amount),
        fee.totalFee
      );

    const orderId = Number(result.lastInsertRowid);
    db.prepare(
      `INSERT INTO tracking_events (order_id, status, location, description, actor_name)
       VALUES (?, 'created', 'Open API', 'สร้างรายการผ่าน External ERP/Merchant API', ?)`
    ).run(orderId, req.apiClient.name);

    const created = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    void dispatchWebhookEvent(db, 'order.created', created);

    res.status(201).json({ order: created, fee_breakdown: fee });
  });

  router.get('/orders/:trackingNumber', (req, res) => {
    const code = String(req.params.trackingNumber).trim().toUpperCase();
    const order = db.prepare('SELECT * FROM orders WHERE UPPER(tracking_number) = ?').get(code);
    if (!order) {
      res.status(404).json({ error: `Order ${code} not found` });
      return;
    }
    const timeline = db
      .prepare('SELECT status, location, description, actor_name, created_at FROM tracking_events WHERE order_id = ? ORDER BY id DESC')
      .all(order.id);
    res.json({ order, timeline });
  });

  return router;
}
