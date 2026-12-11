import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';

export function createFinanceRouter(db) {
  const router = Router();

  router.get('/cod', requireAuth, requireRole('admin', 'driver', 'customer'), (_req, res) => {
    const settlements = db
      .prepare(
        `SELECT cs.*, o.tracking_number, o.sender_name, o.receiver_name, u.full_name as driver_name
         FROM cod_settlements cs
         JOIN orders o ON cs.order_id = o.id
         JOIN users u ON cs.driver_id = u.id
         ORDER BY cs.id DESC`
      )
      .all();

    const summary = db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN status = 'collected' THEN amount ELSE 0 END), 0) as pending_settlement,
           COALESCE(SUM(CASE WHEN status = 'settled_to_merchant' THEN amount ELSE 0 END), 0) as settled_total
         FROM cod_settlements`
      )
      .get();

    res.json({ settlements, summary });
  });

  router.post('/cod/:id/settle', requireAuth, requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    const result = db
      .prepare(`UPDATE cod_settlements SET status = 'settled_to_merchant', settled_at = datetime('now') WHERE id = ?`)
      .run(id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'ไม่พบรายการ COD' });
      return;
    }
    res.json({ success: true, id, status: 'settled_to_merchant' });
  });

  router.get('/billing', requireAuth, requireRole('admin', 'customer'), (_req, res) => {
    const invoices = db
      .prepare(
        `SELECT sender_name,
                COUNT(*) as total_orders,
                SUM(weight_kg) as total_weight_kg,
                SUM(shipping_fee) as total_shipping_fee,
                SUM(CASE WHEN status = 'delivered' THEN cod_amount ELSE 0 END) as total_cod_delivered
         FROM orders
         GROUP BY sender_name
         ORDER BY total_shipping_fee DESC`
      )
      .all();

    res.json({ invoices });
  });

  router.get('/kpi', requireAuth, requireRole('admin'), (_req, res) => {
    const orderStats = db
      .prepare(
        `SELECT
           COUNT(*) as total_orders,
           SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) as delivered_count,
           SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed_count,
           SUM(CASE WHEN status IN ('out_for_delivery', 'assigned') THEN 1 ELSE 0 END) as in_transit_count,
           COALESCE(SUM(shipping_fee), 0) as total_revenue,
           COALESCE(SUM(CASE WHEN status = 'delivered' THEN cod_amount ELSE 0 END), 0) as total_cod
         FROM orders`
      )
      .get();

    const finished = orderStats.delivered_count + orderStats.failed_count;
    const onTimeRate = finished > 0 ? Math.round((orderStats.delivered_count / finished) * 100) : 100;

    const vehiclePerformance = db
      .prepare(
        `SELECT v.id, v.plate_number, v.vehicle_type, u.full_name as driver_name,
                COUNT(o.id) as assigned_jobs,
                SUM(CASE WHEN o.status = 'delivered' THEN 1 ELSE 0 END) as delivered_jobs
         FROM vehicles v
         LEFT JOIN users u ON v.driver_id = u.id
         LEFT JOIN orders o ON o.vehicle_id = v.id
         GROUP BY v.id`
      )
      .all();

    res.json({
      kpi: {
        ...orderStats,
        on_time_delivery_rate: onTimeRate,
      },
      vehicle_performance: vehiclePerformance,
    });
  });

  router.get('/notifications', requireAuth, (_req, res) => {
    const notifications = db
      .prepare(
        `SELECT n.*, o.tracking_number
         FROM notifications n
         JOIN orders o ON n.order_id = o.id
         ORDER BY n.id DESC LIMIT 30`
      )
      .all();
    res.json({ notifications });
  });

  return router;
}
