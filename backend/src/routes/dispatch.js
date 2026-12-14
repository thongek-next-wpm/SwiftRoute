import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { requireAuth, requireRole } from '../middleware/auth.js';
<<<<<<< Updated upstream
import { getMapsConfigStatus, optimizeRouteWithMaps } from '../services/maps.js';
=======
import {
  calculateRoadDistance,
  geocodeAddress,
  getGoogleMapsApiKey,
  getMapsConfigStatus,
  optimizeRouteWithMaps,
} from '../services/maps.js';
import { addLiveClient, broadcastVehicleLocation } from '../services/liveTracking.js';

const JWT_SECRET = process.env.JWT_SECRET || 'swiftroute-dev-secret-change-in-prod';
>>>>>>> Stashed changes

export function createDispatchRouter(db) {
  const router = Router();

  router.get('/vehicles', requireAuth, (_req, res) => {
    const vehicles = db
      .prepare(
        `SELECT v.*, u.full_name as driver_name,
                COALESCE((SELECT SUM(o.weight_kg) FROM orders o WHERE o.vehicle_id = v.id AND o.status IN ('assigned', 'out_for_delivery')), 0) as current_load_kg,
                (SELECT COUNT(*) FROM orders o WHERE o.vehicle_id = v.id AND o.status IN ('assigned', 'out_for_delivery')) as active_orders_count
         FROM vehicles v
         LEFT JOIN users u ON v.driver_id = u.id
         ORDER BY v.id`
      )
      .all();

    const now = Date.now();
    const enriched = vehicles.map((v) => {
      const taxDays = Math.ceil((new Date(String(v.tax_due_date)).getTime() - now) / 86400000);
      const maintDays = Math.ceil((new Date(String(v.maintenance_due_date)).getTime() - now) / 86400000);
      return {
        ...v,
        tax_alert: taxDays <= 30,
        tax_days_remaining: taxDays,
        maintenance_alert: maintDays <= 14,
        maintenance_days_remaining: maintDays,
      };
    });

    res.json({ vehicles: enriched });
  });

  router.post('/vehicles', requireAuth, requireRole('admin'), (req, res) => {
    const { plate_number, vehicle_type, max_weight_kg, zone_code, tax_due_date, maintenance_due_date, driver_id } =
      req.body ?? {};
    if (!plate_number || !vehicle_type || !max_weight_kg) {
      res.status(400).json({ error: 'กรุณาระบุทะเบียนรถ ประเภทรถ และน้ำหนักบรรทุกสูงสุด' });
      return;
    }

    const result = db
      .prepare(
        `INSERT INTO vehicles (plate_number, vehicle_type, max_weight_kg, zone_code, tax_due_date, maintenance_due_date, driver_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        String(plate_number),
        String(vehicle_type),
        Number(max_weight_kg),
        String(zone_code || 'BKK-C'),
        String(tax_due_date || '2027-06-01'),
        String(maintenance_due_date || '2027-03-01'),
        driver_id ? Number(driver_id) : null
      );

    const created = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(Number(result.lastInsertRowid));
    res.status(201).json({ vehicle: created });
  });

  router.post('/assign', requireAuth, requireRole('admin'), (req, res) => {
    const { order_ids, vehicle_id, driver_id } = req.body ?? {};
    if (!Array.isArray(order_ids) || order_ids.length === 0 || !vehicle_id) {
      res.status(400).json({ error: 'กรุณาเลือกออเดอร์และรถขนส่ง' });
      return;
    }

    const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(Number(vehicle_id));
    if (!vehicle) {
      res.status(404).json({ error: 'ไม่พบข้อมูลรถขนส่ง' });
      return;
    }

    const resolvedDriverId = driver_id ? Number(driver_id) : vehicle.driver_id;
    if (!resolvedDriverId) {
      res.status(400).json({ error: 'กรุณาระบุพนักงานขับรถสำหรับรถคันนี้' });
      return;
    }

    const currentLoad = db
      .prepare(
        `SELECT COALESCE(SUM(weight_kg), 0) as total FROM orders WHERE vehicle_id = ? AND status IN ('assigned', 'out_for_delivery')`
      )
      .get(vehicle.id);

    const placeholders = order_ids.map(() => '?').join(',');
    const targetOrders = db
      .prepare(`SELECT id, tracking_number, weight_kg FROM orders WHERE id IN (${placeholders})`)
      .all(...order_ids.map(Number));

    const addedWeight = targetOrders.reduce((sum, o) => sum + o.weight_kg, 0);
    if (currentLoad.total + addedWeight > vehicle.max_weight_kg) {
      res.status(400).json({
        error: `น้ำหนักเกินพิกัดรถ (${(currentLoad.total + addedWeight).toFixed(1)} / ${vehicle.max_weight_kg} กก.)`,
      });
      return;
    }

    const driver = db.prepare('SELECT full_name FROM users WHERE id = ?').get(resolvedDriverId);

    db.exec('BEGIN');
    try {
      const updateOrder = db.prepare(
        `UPDATE orders SET vehicle_id = ?, driver_id = ?, status = 'assigned', updated_at = datetime('now') WHERE id = ?`
      );
      const insertEvent = db.prepare(
        `INSERT INTO tracking_events (order_id, status, location, description, actor_name)
         VALUES (?, 'assigned', ?, ?, ?)`
      );
      for (const o of targetOrders) {
        updateOrder.run(vehicle.id, resolvedDriverId, o.id);
        insertEvent.run(
          o.id,
          `รถ ${vehicle.plate_number}`,
          `มอบหมายงานให้คนขับ ${driver?.full_name ?? ''} เรียบร้อย`,
          req.user?.full_name ?? 'Dispatcher'
        );
      }
      db.prepare(`UPDATE vehicles SET driver_id = ?, status = 'on_route', updated_at = datetime('now') WHERE id = ?`).run(
        resolvedDriverId,
        vehicle.id
      );
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    res.json({ assigned_count: targetOrders.length, vehicle_id: vehicle.id, driver_id: resolvedDriverId });
  });

  router.post('/optimize', requireAuth, requireRole('admin', 'driver'), async (req, res) => {
    const { vehicle_id } = req.body ?? {};
    if (!vehicle_id) {
      res.status(400).json({ error: 'กรุณาระบุ vehicle_id' });
      return;
    }

    const vehicle = db.prepare('SELECT id, current_lat, current_lng FROM vehicles WHERE id = ?').get(Number(vehicle_id));
    if (!vehicle) {
      res.status(404).json({ error: 'ไม่พบรถขนส่ง' });
      return;
    }

    const stops = db
      .prepare(
        `SELECT id, tracking_number, receiver_name, receiver_address, receiver_lat as lat, receiver_lng as lng
         FROM orders
         WHERE vehicle_id = ? AND status IN ('assigned', 'out_for_delivery')`
      )
      .all(vehicle.id);

<<<<<<< Updated upstream
    const { ordered, totalDistanceKm, totalDurationMin, overviewPolyline, legs, provider } = await optimizeRouteWithMaps(
=======
    const { ordered, totalDistanceKm, durationText, googleMapsNavUrl, provider } = await optimizeRouteWithMaps(
>>>>>>> Stashed changes
      vehicle.current_lat,
      vehicle.current_lng,
      stops
    );

    const updateSeq = db.prepare("UPDATE orders SET route_sequence = ?, updated_at = datetime('now') WHERE id = ?");
    ordered.forEach((stop, index) => {
      updateSeq.run(index + 1, stop.id);
    });

    res.json({
      vehicle_id: vehicle.id,
      provider,
      total_distance_km: totalDistanceKm,
<<<<<<< Updated upstream
      total_duration_min: totalDurationMin,
      overview_polyline: overviewPolyline,
      legs,
=======
      duration_text: durationText,
      google_maps_nav_url: googleMapsNavUrl,
>>>>>>> Stashed changes
      ordered_stops: ordered.map((s, idx) => ({ ...s, route_sequence: idx + 1 })),
    });
  });

  // Google Maps JS API config for Frontend
  router.get('/maps-config', requireAuth, (_req, res) => {
    const status = getMapsConfigStatus();
    res.json({
      ...status,
      api_key: getGoogleMapsApiKey(),
    });
  });

  // Google Geocoding API
  router.post('/geocode', requireAuth, async (req, res) => {
    const { address, zone_code = 'BKK-C' } = req.body ?? {};
    if (!address || !String(address).trim()) {
      res.status(400).json({ error: 'กรุณาระบุที่อยู่ที่ต้องการค้นหาพิกัด' });
      return;
    }
    const result = await geocodeAddress(String(address).trim(), String(zone_code));
    res.json(result);
  });

  // Google Distance Matrix API
  router.post('/distance', requireAuth, async (req, res) => {
    const { origin_lat, origin_lng, dest_lat, dest_lng } = req.body ?? {};
    if (
      [origin_lat, origin_lng, dest_lat, dest_lng].some(
        (v) => v === undefined || v === null || Number.isNaN(Number(v))
      )
    ) {
      res.status(400).json({ error: 'กรุณาระบุพิกัดต้นทางและปลายทางให้ถูกต้อง' });
      return;
    }
    const result = await calculateRoadDistance(Number(origin_lat), Number(origin_lng), Number(dest_lat), Number(dest_lng));
    res.json(result);
  });

  router.get('/live-map', requireAuth, (_req, res) => {
    const vehicles = db
      .prepare(
        `SELECT v.id, v.plate_number, v.vehicle_type, v.zone_code, v.status,
                v.current_lat, v.current_lng, v.updated_at, u.full_name as driver_name,
                (SELECT COUNT(*) FROM orders o WHERE o.vehicle_id = v.id AND o.status IN ('assigned', 'out_for_delivery')) as pending_stops,
                (SELECT COUNT(*) FROM orders o WHERE o.vehicle_id = v.id AND o.status = 'delivered') as completed_stops
         FROM vehicles v
         LEFT JOIN users u ON v.driver_id = u.id
         ORDER BY v.id`
      )
      .all();

    const activeOrders = db
      .prepare(
        `SELECT id, tracking_number, receiver_name, receiver_address, receiver_lat, receiver_lng, zone_code, status, vehicle_id, route_sequence
         FROM orders
         WHERE status IN ('assigned', 'out_for_delivery')
         ORDER BY route_sequence ASC, id ASC`
      )
      .all();

    res.json({ vehicles, active_orders: activeOrders, maps: getMapsConfigStatus() });
<<<<<<< Updated upstream
=======
  });

  // Real-time Server-Sent Events (SSE) stream for live GPS tracking
  router.get('/live-stream', (req, res) => {
    const token = String(req.query.token || '').trim() || String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) {
      res.status(401).json({ error: 'Missing token' });
      return;
    }
    try {
      jwt.verify(token, JWT_SECRET);
    } catch {
      res.status(401).json({ error: 'Invalid token' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`event: connected\ndata: ${JSON.stringify({ status: 'live', timestamp: new Date().toISOString() })}\n\n`);
    addLiveClient(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(`: ping\n\n`);
      } catch {
        clearInterval(heartbeat);
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeat);
    });
  });

  // Move on-route vehicles one step toward their next delivery stop (for live real-time demo/testing)
  router.post('/simulate-step', requireAuth, requireRole('admin'), (_req, res) => {
    const onRouteVehicles = db.prepare(`SELECT * FROM vehicles WHERE status = 'on_route'`).all();
    const updates = [];

    for (const v of onRouteVehicles) {
      const nextStop = db
        .prepare(
          `SELECT receiver_lat, receiver_lng FROM orders
           WHERE vehicle_id = ? AND status IN ('assigned', 'out_for_delivery')
           ORDER BY COALESCE(route_sequence, 999) ASC, id ASC LIMIT 1`
        )
        .get(v.id);

      const targetLat = nextStop ? nextStop.receiver_lat : v.current_lat + (Math.random() - 0.5) * 0.01;
      const targetLng = nextStop ? nextStop.receiver_lng : v.current_lng + (Math.random() - 0.5) * 0.01;

      const dLat = targetLat - v.current_lat;
      const dLng = targetLng - v.current_lng;
      const dist = Math.hypot(dLat, dLng);

      // Step ~250m toward the next stop (or slight jitter if already near)
      const step = dist > 0.0025 ? 0.0022 : dist * 0.5;
      const nextLat = dist > 0.0004 ? v.current_lat + (dLat / dist) * step : v.current_lat + (Math.random() - 0.5) * 0.0012;
      const nextLng = dist > 0.0004 ? v.current_lng + (dLng / dist) * step : v.current_lng + (Math.random() - 0.5) * 0.0012;
      const updatedAt = new Date().toISOString();

      db.prepare(`UPDATE vehicles SET current_lat = ?, current_lng = ?, updated_at = ? WHERE id = ?`).run(
        nextLat,
        nextLng,
        updatedAt,
        v.id
      );

      const payload = {
        vehicle_id: v.id,
        plate_number: v.plate_number,
        lat: nextLat,
        lng: nextLng,
        speed_kmh: Math.round(32 + Math.random() * 24),
        updated_at: updatedAt,
      };
      broadcastVehicleLocation(payload);
      updates.push(payload);
    }

    res.json({ moved: updates.length, updates });
>>>>>>> Stashed changes
  });

  return router;
}
