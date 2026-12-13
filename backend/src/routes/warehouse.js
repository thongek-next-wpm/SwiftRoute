import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ZONES } from '../utils/pricing.js';
import { sendLineNotification } from '../services/lineNotify.js';
import { dispatchWebhookEvent } from '../services/webhooks.js';

export function createWarehouseRouter(db) {
  const router = Router();

  router.post('/scan', requireAuth, requireRole('admin', 'warehouse'), (req, res) => {
    const { tracking_number, action, expected_zone } = req.body ?? {};
    if (!tracking_number || !action) {
      res.status(400).json({ error: 'กรุณาระบุเลข Tracking และประเภทการสแกน (check_in | sort | load)' });
      return;
    }

    const normalized = String(tracking_number).trim().toUpperCase();
    const order = db
      .prepare(
        `SELECT o.*, v.plate_number as vehicle_plate, v.zone_code as vehicle_zone
         FROM orders o
         LEFT JOIN vehicles v ON o.vehicle_id = v.id
         WHERE UPPER(o.tracking_number) = ?`
      )
      .get(normalized);

    if (!order) {
      res.status(404).json({ error: `ไม่พบพัสดุหมายเลข ${normalized}` });
      return;
    }

    const zoneInfo = ZONES[order.zone_code] ?? { code: order.zone_code, name: order.zone_code };

    if (action === 'check_in') {
      db.prepare(`UPDATE orders SET status = 'in_warehouse', updated_at = datetime('now') WHERE id = ?`).run(order.id);
      db.prepare(
        `INSERT INTO tracking_events (order_id, status, location, description, actor_name)
         VALUES (?, 'in_warehouse', 'ศูนย์คัดแยกสินค้า (Hub)', 'สแกนรับพัสดุเข้าคลังเรียบร้อย', ?)`
      ).run(order.id, req.user?.full_name ?? 'Warehouse Staff');

      res.json({
        success: true,
        new_status: 'in_warehouse',
        order_id: order.id,
        tracking_number: order.tracking_number,
        zone_code: order.zone_code,
        zone_name: zoneInfo.name,
        warning: null,
      });
      return;
    }

    if (action === 'sort') {
      const mismatch = expected_zone && expected_zone !== 'all' && expected_zone !== order.zone_code;
      if (!mismatch) {
        db.prepare(`UPDATE orders SET status = 'sorted', updated_at = datetime('now') WHERE id = ?`).run(order.id);
        db.prepare(
          `INSERT INTO tracking_events (order_id, status, location, description, actor_name)
           VALUES (?, 'sorted', ?, ?, ?)`
        ).run(
          order.id,
          `ช่องคัดแยกโซน ${order.zone_code}`,
          `คัดแยกพัสดุเข้าสายรถ ${order.zone_code} (${zoneInfo.name})`,
          req.user?.full_name ?? 'Warehouse Staff'
        );
      }

      res.json({
        success: !mismatch,
        new_status: mismatch ? order.status : 'sorted',
        order_id: order.id,
        tracking_number: order.tracking_number,
        zone_code: order.zone_code,
        zone_name: zoneInfo.name,
        warning: mismatch
          ? `คำเตือน! พัสดุนี้เป็นโซน ${order.zone_code} ไม่ตรงกับช่องคัดแยก ${expected_zone}`
          : null,
      });
      return;
    }

    if (action === 'load') {
      const mismatch = expected_zone && expected_zone !== 'all' && expected_zone !== order.zone_code;
      if (mismatch) {
        res.status(409).json({
          success: false,
          error: `ห้ามขึ้นรถผิดสาย! พัสดุ ${order.tracking_number} เป็นโซน ${order.zone_code} (ไม่ใช่ ${expected_zone})`,
          zone_code: order.zone_code,
          zone_name: zoneInfo.name,
        });
        return;
      }

      db.prepare(`UPDATE orders SET status = 'out_for_delivery', updated_at = datetime('now') WHERE id = ?`).run(order.id);
      db.prepare(
        `INSERT INTO tracking_events (order_id, status, location, description, actor_name)
         VALUES (?, 'out_for_delivery', ?, 'สแกนปล่อยพัสดุขึ้นรถขนส่งเรียบร้อย กำลังนำส่ง', ?)`
      ).run(
        order.id,
        order.vehicle_plate ? `รถ ${order.vehicle_plate}` : `สายรถ ${order.zone_code}`,
        req.user?.full_name ?? 'Warehouse Staff'
      );

      void sendLineNotification(db, {
        orderId: order.id,
        recipient: String(order.receiver_phone || '-'),
        message: `พัสดุ ${order.tracking_number} ออกจากคลังและกำลังนำส่งถึงคุณแล้ว`,
      });
      void dispatchWebhookEvent(db, 'order.out_for_delivery', {
        order_id: order.id,
        tracking_number: order.tracking_number,
        status: 'out_for_delivery',
        zone_code: order.zone_code,
      });

      res.json({
        success: true,
        new_status: 'out_for_delivery',
        order_id: order.id,
        tracking_number: order.tracking_number,
        zone_code: order.zone_code,
        zone_name: zoneInfo.name,
        warning: null,
      });
      return;
    }

    res.status(400).json({ error: 'action ต้องเป็น check_in, sort หรือ load' });
  });

  router.get('/summary', requireAuth, requireRole('admin', 'warehouse'), (_req, res) => {
    const byStatus = db.prepare(`SELECT status, COUNT(*) as count FROM orders GROUP BY status`).all();
    const byZone = db
      .prepare(
        `SELECT zone_code, COUNT(*) as count
         FROM orders
         WHERE status IN ('created', 'in_warehouse', 'sorted', 'assigned')
         GROUP BY zone_code`
      )
      .all();
    const recentScans = db
      .prepare(
        `SELECT te.*, o.tracking_number, o.zone_code
         FROM tracking_events te
         JOIN orders o ON te.order_id = o.id
         WHERE te.status IN ('in_warehouse', 'sorted', 'out_for_delivery')
         ORDER BY te.id DESC LIMIT 15`
      )
      .all();

    res.json({ by_status: byStatus, by_zone: byZone, recent_scans: recentScans });
  });

  return router;
}
