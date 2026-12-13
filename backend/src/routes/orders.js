import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { calculateShippingFee, generateTrackingNumber, ZONES } from '../utils/pricing.js';
import { geocodeAddress } from '../services/maps.js';

export function createOrdersRouter(db) {
  const router = Router();

  router.get('/zones', (_req, res) => {
    res.json({ zones: Object.values(ZONES) });
  });

  router.post('/calculate-fee', (req, res) => {
    const { weight_kg, volume_cm3, zone_code, cod_amount, distance_km } = req.body ?? {};
    const breakdown = calculateShippingFee({
      weightKg: Number(weight_kg) || 1,
      volumeCm3: volume_cm3 ? Number(volume_cm3) : undefined,
      zoneCode: String(zone_code || 'BKK-C'),
      codAmount: cod_amount ? Number(cod_amount) : 0,
      distanceKm: distance_km ? Number(distance_km) : undefined,
    });
    res.json(breakdown);
  });

  router.get('/track/:trackingNumber', (req, res) => {
    const trackingNumber = String(req.params.trackingNumber).trim().toUpperCase();
    const order = db
      .prepare(
        `SELECT o.id, o.tracking_number, o.sender_name, o.receiver_name, o.receiver_address,
                o.receiver_lat, o.receiver_lng,
                o.zone_code, o.weight_kg, o.cod_amount, o.shipping_fee, o.status,
                o.created_at, o.updated_at,
                u.full_name as driver_name, v.plate_number as vehicle_plate,
                v.current_lat as vehicle_lat, v.current_lng as vehicle_lng
         FROM orders o
         LEFT JOIN users u ON o.driver_id = u.id
         LEFT JOIN vehicles v ON o.vehicle_id = v.id
         WHERE UPPER(o.tracking_number) = ?`
      )
      .get(trackingNumber);

    if (!order) {
      res.status(404).json({ error: `ไม่พบหมายเลขพัสดุ ${trackingNumber}` });
      return;
    }

    const timeline = db
      .prepare(
        `SELECT id, status, location, description, actor_name, created_at
         FROM tracking_events
         WHERE order_id = ?
         ORDER BY id DESC`
      )
      .all(Number(order.id));

    const epod = db
      .prepare(
        `SELECT type, failure_reason, gps_lat, gps_lng, captured_at,
                CASE WHEN photo_data != '' THEN 1 ELSE 0 END as has_photo,
                CASE WHEN signature_data != '' THEN 1 ELSE 0 END as has_signature
         FROM epods WHERE order_id = ? ORDER BY id DESC LIMIT 1`
      )
      .get(Number(order.id));

    res.json({ order, timeline, epod: epod ?? null });
  });

  router.get('/', requireAuth, (req, res) => {
    const { status, zone_code, search } = req.query;
    const conditions = [];
    const params = [];

    if (req.user?.role === 'customer') {
      conditions.push('o.customer_id = ?');
      params.push(req.user.id);
    } else if (req.user?.role === 'driver') {
      conditions.push('o.driver_id = ?');
      params.push(req.user.id);
    }

    if (status && status !== 'all') {
      conditions.push('o.status = ?');
      params.push(String(status));
    }
    if (zone_code && zone_code !== 'all') {
      conditions.push('o.zone_code = ?');
      params.push(String(zone_code));
    }
    if (search) {
      conditions.push('(o.tracking_number LIKE ? OR o.receiver_name LIKE ? OR o.sender_name LIKE ?)');
      const q = `%${String(search)}%`;
      params.push(q, q, q);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const orders = db
      .prepare(
        `SELECT o.*, u.full_name as driver_name, v.plate_number as vehicle_plate
         FROM orders o
         LEFT JOIN users u ON o.driver_id = u.id
         LEFT JOIN vehicles v ON o.vehicle_id = v.id
         ${where}
         ORDER BY o.id DESC`
      )
      .all(...params);

    res.json({ orders });
  });

  router.post('/', requireAuth, requireRole('admin', 'customer', 'warehouse'), async (req, res) => {
    const body = req.body ?? {};
    const {
      sender_name,
      sender_phone,
      sender_address,
      receiver_name,
      receiver_phone,
      receiver_address,
      receiver_lat,
      receiver_lng,
      zone_code = 'BKK-C',
      weight_kg = 1,
      volume_cm3 = 2000,
      cod_amount = 0,
      distance_km,
    } = body;

    if (!sender_name || !receiver_name || !receiver_address) {
      res.status(400).json({ error: 'กรุณาระบุชื่อผู้ส่ง ผู้รับ และที่อยู่ปลายทาง' });
      return;
    }

    const zone = ZONES[String(zone_code)] ?? ZONES['BKK-C'];
    let lat = receiver_lat ? Number(receiver_lat) : null;
    let lng = receiver_lng ? Number(receiver_lng) : null;

    if (lat == null || lng == null || Number.isNaN(lat) || Number.isNaN(lng)) {
      const geo = await geocodeAddress(String(receiver_address), zone.code);
      lat = geo.lat;
      lng = geo.lng;
    }

    const fee = calculateShippingFee({
      weightKg: Number(weight_kg),
      volumeCm3: Number(volume_cm3),
      zoneCode: zone.code,
      codAmount: Number(cod_amount),
      distanceKm: distance_km ? Number(distance_km) : undefined,
    });

    const trackingNumber = generateTrackingNumber();
    const customerId = req.user?.role === 'customer' ? req.user.id : body.customer_id ?? null;

    const result = db
      .prepare(
        `INSERT INTO orders (
          tracking_number, customer_id, sender_name, sender_phone, sender_address,
          receiver_name, receiver_phone, receiver_address, receiver_lat, receiver_lng,
          zone_code, weight_kg, volume_cm3, cod_amount, shipping_fee, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'created')`
      )
      .run(
        trackingNumber,
        customerId,
        String(sender_name),
        String(sender_phone || '-'),
        String(sender_address || '-'),
        String(receiver_name),
        String(receiver_phone || '-'),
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
       VALUES (?, 'created', 'ระบบออนไลน์', 'สร้างรายการส่งพัสดุเรียบร้อย', ?)`
    ).run(orderId, req.user?.full_name ?? 'System');

    const created = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    res.status(201).json({ order: created, fee_breakdown: fee });
  });

  router.post('/import', requireAuth, requireRole('admin', 'customer', 'warehouse'), (req, res) => {
    const { items } = req.body ?? {};
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'กรุณาส่งรายการ orders อย่างน้อย 1 รายการ' });
      return;
    }

    const insertOrder = db.prepare(
      `INSERT INTO orders (
        tracking_number, customer_id, sender_name, sender_phone, sender_address,
        receiver_name, receiver_phone, receiver_address, receiver_lat, receiver_lng,
        zone_code, weight_kg, volume_cm3, cod_amount, shipping_fee, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'created')`
    );
    const insertEvent = db.prepare(
      `INSERT INTO tracking_events (order_id, status, location, description, actor_name)
       VALUES (?, 'created', 'นำเข้าไฟล์ CSV', 'สร้างรายการจากการนำเข้าข้อมูลจำนวนมาก', ?)`
    );

    const createdOrders = [];
    const customerId = req.user?.role === 'customer' ? req.user.id : null;

    db.exec('BEGIN');
    try {
      for (const item of items) {
        if (!item.receiver_name || !item.receiver_address) continue;
        const zone = ZONES[String(item.zone_code || 'BKK-C')] ?? ZONES['BKK-C'];
        const weightKg = Number(item.weight_kg) || 1;
        const volumeCm3 = Number(item.volume_cm3) || 2000;
        const codAmount = Number(item.cod_amount) || 0;
        const fee = calculateShippingFee({ weightKg, volumeCm3, zoneCode: zone.code, codAmount });
        const trackingNumber = generateTrackingNumber();
        const lat = zone.centerLat + (Math.random() - 0.5) * 0.03;
        const lng = zone.centerLng + (Math.random() - 0.5) * 0.03;

        const resInsert = insertOrder.run(
          trackingNumber,
          customerId,
          String(item.sender_name || req.user?.full_name || 'ผู้ส่ง'),
          String(item.sender_phone || '-'),
          String(item.sender_address || '-'),
          String(item.receiver_name),
          String(item.receiver_phone || '-'),
          String(item.receiver_address),
          lat,
          lng,
          zone.code,
          weightKg,
          volumeCm3,
          codAmount,
          fee.totalFee
        );
        const orderId = Number(resInsert.lastInsertRowid);
        insertEvent.run(orderId, req.user?.full_name ?? 'System');
        createdOrders.push(db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId));
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    res.status(201).json({ imported_count: createdOrders.length, orders: createdOrders });
  });

  return router;
}
