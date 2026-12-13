import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  calculateDistanceMatrix,
  geocodeAddress,
  getPublicMapsConfig,
  getRouteDirections,
  testGoogleMapsConnection,
} from '../services/maps.js';

export function createMapsRouter(db) {
  const router = Router();

  // Public config so frontend (including Public Tracking) can load Google Maps JS API
  router.get('/config', (_req, res) => {
    res.json(getPublicMapsConfig());
  });

  // Geocode an address string into coordinates (lat, lng)
  router.post('/geocode', requireAuth, async (req, res) => {
    const { address, zone_code } = req.body ?? {};
    if (!address || !String(address).trim()) {
      res.status(400).json({ error: 'กรุณาระบุที่อยู่สำหรับค้นหาพิกัด' });
      return;
    }

    const result = await geocodeAddress(String(address), String(zone_code || 'BKK-C'));
    res.json(result);
  });

  // Calculate driving distance & duration using Google Distance Matrix API (with Haversine fallback)
  router.post('/distance', requireAuth, async (req, res) => {
    const { origin, destination } = req.body ?? {};
    if (!origin || !destination) {
      res.status(400).json({ error: 'กรุณาระบุ origin และ destination' });
      return;
    }

    const result = await calculateDistanceMatrix(origin, destination);
    res.json(result);
  });

  // Get directions polyline & ETA for a vehicle's active stops or custom stops
  router.post('/directions', requireAuth, async (req, res) => {
    const { vehicle_id, origin, stops } = req.body ?? {};

    if (vehicle_id) {
      const vehicle = db
        .prepare('SELECT id, plate_number, current_lat, current_lng FROM vehicles WHERE id = ?')
        .get(Number(vehicle_id));
      if (!vehicle) {
        res.status(404).json({ error: 'ไม่พบรถขนส่ง' });
        return;
      }

      const activeStops = db
        .prepare(
          `SELECT id, tracking_number, receiver_name, receiver_address, receiver_lat as lat, receiver_lng as lng, route_sequence
           FROM orders
           WHERE vehicle_id = ? AND status IN ('assigned', 'out_for_delivery')
           ORDER BY COALESCE(route_sequence, 9999) ASC, id ASC`
        )
        .all(vehicle.id);

      const route = await getRouteDirections(
        { lat: vehicle.current_lat, lng: vehicle.current_lng },
        activeStops
      );
      res.json({
        vehicle_id: vehicle.id,
        plate_number: vehicle.plate_number,
        origin: { lat: vehicle.current_lat, lng: vehicle.current_lng },
        stops: activeStops,
        ...route,
      });
      return;
    }

    if (!origin || !Array.isArray(stops) || stops.length === 0) {
      res.status(400).json({ error: 'กรุณาระบุ vehicle_id หรือ origin และ stops' });
      return;
    }

    const route = await getRouteDirections(origin, stops);
    res.json({ origin, stops, ...route });
  });

  // Test Google Maps API key connectivity (Admin)
  router.post('/test', requireAuth, requireRole('admin'), async (_req, res) => {
    const result = await testGoogleMapsConnection();
    res.json(result);
  });

  return router;
}
