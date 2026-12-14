import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
<<<<<<< Updated upstream
import { saveEpodMedia } from '../services/storage.js';
import { sendLineNotification } from '../services/lineNotify.js';
import { dispatchWebhookEvent } from '../services/webhooks.js';
=======
import { broadcastVehicleLocation } from '../services/liveTracking.js';
>>>>>>> Stashed changes

export function createDriverRouter(db) {
  const router = Router();

  router.get('/jobs', requireAuth, requireRole('driver', 'admin'), (req, res) => {
    const driverId = req.user?.role === 'admin' && req.query.driver_id ? Number(req.query.driver_id) : req.user?.id;
    const jobs = db
      .prepare(
        `SELECT o.*, v.plate_number as vehicle_plate
         FROM orders o
         LEFT JOIN vehicles v ON o.vehicle_id = v.id
         WHERE o.driver_id = ?
         ORDER BY
           CASE o.status
             WHEN 'out_for_delivery' THEN 1
             WHEN 'assigned' THEN 2
             WHEN 'delivered' THEN 3
             ELSE 4
           END,
           COALESCE(o.route_sequence, 9999) ASC,
           o.id ASC`
      )
      .all(driverId ?? 0);

    res.json({ jobs });
  });

  router.post('/epod', requireAuth, requireRole('driver', 'admin'), async (req, res) => {
    const {
      order_id,
      type,
      photo_data = '',
      signature_data = '',
      failure_reason = '',
      gps_lat,
      gps_lng,
      payment_method = 'cash',
      captured_at,
    } = req.body ?? {};

    if (!order_id || !type || !['delivered', 'failed'].includes(type)) {
      res.status(400).json({ error: 'กรุณาระบุ order_id และ type (delivered | failed)' });
      return;
    }

    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(order_id));
    if (!order) {
      res.status(404).json({ error: 'ไม่พบรายการออเดอร์' });
      return;
    }

    const driverId = req.user?.id ?? order.driver_id ?? 1;
    const captureTime = captured_at ? String(captured_at) : new Date().toISOString();
    const locLabel = gps_lat && gps_lng ? `${Number(gps_lat).toFixed(4)}, ${Number(gps_lng).toFixed(4)}` : 'GPS จุดส่งมอบ';

    // #9 Save e-POD photo & signature to S3/R2 or local disk instead of raw Base64
    const storedPhotoUrl = await saveEpodMedia(photo_data, { orderId: order.id, kind: 'photo' });
    const storedSigUrl = await saveEpodMedia(signature_data, { orderId: order.id, kind: 'signature' });

    db.exec('BEGIN');
    try {
      db.prepare(
        `INSERT INTO epods (order_id, driver_id, type, photo_data, signature_data, failure_reason, gps_lat, gps_lng, captured_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        order.id,
        driverId,
        type,
        storedPhotoUrl,
        storedSigUrl,
        String(failure_reason),
        gps_lat ? Number(gps_lat) : null,
        gps_lng ? Number(gps_lng) : null,
        captureTime
      );

      db.prepare(`UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(type, order.id);

      const desc =
        type === 'delivered'
          ? 'ส่งมอบพัสดุสำเร็จ พร้อมบันทึกภาพถ่ายและลายเซ็น e-POD'
          : `จัดส่งไม่สำเร็จ: ${failure_reason || 'ไม่ระบุเหตุผล'}`;

      db.prepare(
        `INSERT INTO tracking_events (order_id, status, location, description, actor_name)
         VALUES (?, ?, ?, ?, ?)`
      ).run(order.id, type, locLabel, desc, req.user?.full_name ?? 'Driver');

      if (type === 'delivered' && order.cod_amount > 0) {
        db.prepare(
          `INSERT OR IGNORE INTO cod_settlements (order_id, driver_id, amount, payment_method, status)
           VALUES (?, ?, ?, ?, 'collected')`
        ).run(order.id, driverId, order.cod_amount, payment_method === 'transfer' ? 'transfer' : 'cash');
      }

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    // #7 Send real LINE Messaging API push notification (or simulated when token unset)
    const lineMessage =
      type === 'delivered'
        ? `พัสดุ ${order.tracking_number} จัดส่งสำเร็จเรียบร้อย ขอบคุณที่ใช้บริการ SwiftRoute`
        : `พัสดุ ${order.tracking_number} จัดส่งไม่สำเร็จ (${failure_reason || 'ติดต่อผู้รับไม่ได้'})`;
    void sendLineNotification(db, {
      orderId: order.id,
      recipient: order.receiver_phone || '-',
      message: lineMessage,
    });

    // #13 Dispatch outbound webhook event
    void dispatchWebhookEvent(db, type === 'delivered' ? 'order.delivered' : 'order.failed', {
      order_id: order.id,
      tracking_number: order.tracking_number,
      status: type,
      photo_url: storedPhotoUrl,
      signature_url: storedSigUrl,
    });

    res.status(201).json({
      success: true,
      order_id: order.id,
      status: type,
      photo_url: storedPhotoUrl,
      signature_url: storedSigUrl,
    });
  });

  router.post('/location', requireAuth, requireRole('driver', 'admin'), (req, res) => {
    const { lat, lng, vehicle_id, speed_kmh = 0, heading = 0 } = req.body ?? {};
    if (typeof lat !== 'number' || typeof lng !== 'number') {
      res.status(400).json({ error: 'กรุณาระบุพิกัด lat และ lng' });
      return;
    }

    const vehicle =
      req.user?.role === 'admin' && vehicle_id
        ? db.prepare('SELECT id, plate_number, driver_id FROM vehicles WHERE id = ?').get(Number(vehicle_id))
        : db.prepare('SELECT id, plate_number, driver_id FROM vehicles WHERE driver_id = ?').get(req.user?.id ?? 0);

    if (!vehicle) {
      res.status(404).json({ error: 'ไม่พบรถขนส่งที่ผูกกับพนักงานขับรถนี้' });
      return;
    }

    const updatedAt = new Date().toISOString();
    db.prepare(`UPDATE vehicles SET current_lat = ?, current_lng = ?, updated_at = ? WHERE id = ?`).run(
      lat,
      lng,
      updatedAt,
      vehicle.id
    );

    const eventPayload = {
      vehicle_id: vehicle.id,
      plate_number: vehicle.plate_number,
      lat,
      lng,
      speed_kmh: Number(speed_kmh) || 0,
      heading: Number(heading) || 0,
      updated_at: updatedAt,
    };
    broadcastVehicleLocation(eventPayload);

    res.json({ updated: true, ...eventPayload });
  });

  return router;
}
