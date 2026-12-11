import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';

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

  router.post('/epod', requireAuth, requireRole('driver', 'admin'), (req, res) => {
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

    db.exec('BEGIN');
    try {
      db.prepare(
        `INSERT INTO epods (order_id, driver_id, type, photo_data, signature_data, failure_reason, gps_lat, gps_lng, captured_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        order.id,
        driverId,
        type,
        String(photo_data),
        String(signature_data),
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

      db.prepare(
        `INSERT INTO notifications (order_id, channel, recipient, message)
         VALUES (?, 'LINE_OA', ?, ?)`
      ).run(
        order.id,
        order.receiver_phone || '-',
        type === 'delivered'
          ? `พัสดุ ${order.tracking_number} จัดส่งสำเร็จเรียบร้อย ขอบคุณที่ใช้บริการ SwiftRoute`
          : `พัสดุ ${order.tracking_number} จัดส่งไม่สำเร็จ (${failure_reason || 'ติดต่อผู้รับไม่ได้'})`
      );

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    res.status(201).json({ success: true, order_id: order.id, status: type });
  });

  router.post('/location', requireAuth, requireRole('driver', 'admin'), (req, res) => {
    const { lat, lng } = req.body ?? {};
    if (typeof lat !== 'number' || typeof lng !== 'number') {
      res.status(400).json({ error: 'กรุณาระบุพิกัด lat และ lng' });
      return;
    }

    const result = db
      .prepare(`UPDATE vehicles SET current_lat = ?, current_lng = ?, updated_at = datetime('now') WHERE driver_id = ?`)
      .run(lat, lng, req.user?.id ?? 0);

    res.json({ updated: result.changes > 0, lat, lng });
  });

  return router;
}
