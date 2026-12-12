import { optimizeStopSequence } from '../utils/pricing.js';

export function getMapsConfigStatus() {
  return {
    provider: process.env.GOOGLE_MAPS_API_KEY ? 'google_maps' : 'builtin_haversine',
    configured: Boolean(process.env.GOOGLE_MAPS_API_KEY),
  };
}

/**
 * Optimize stop sequence using Google Maps Directions API (optimize:true) when GOOGLE_MAPS_API_KEY is set,
 * falling back to local Haversine nearest-neighbor algorithm (#12).
 */
export async function optimizeRouteWithMaps(startLat, startLng, stops) {
  if (stops.length === 0) {
    return { ordered: [], totalDistanceKm: 0, provider: 'builtin_haversine' };
  }

  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (apiKey && stops.length >= 2 && stops.length <= 23) {
    try {
      const origin = `${startLat},${startLng}`;
      const destination = `${stops[stops.length - 1].lat},${stops[stops.length - 1].lng}`;
      const waypoints = stops.map((s) => `${s.lat},${s.lng}`).join('|');
      const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&waypoints=optimize:true|${encodeURIComponent(waypoints)}&key=${encodeURIComponent(apiKey)}`;

      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'OK' && data.routes?.[0]) {
          const route = data.routes[0];
          const orderIndices = route.waypoint_order || stops.map((_, i) => i);
          const ordered = orderIndices.map((idx) => stops[idx]).filter(Boolean);
          const totalMeters = (route.legs || []).reduce((sum, leg) => sum + (leg.distance?.value || 0), 0);
          return {
            ordered,
            totalDistanceKm: Number((totalMeters / 1000).toFixed(2)),
            provider: 'google_maps',
          };
        }
      }
    } catch {
      // fall back to local optimizer
    }
  }

  const local = optimizeStopSequence(startLat, startLng, stops);
  return {
    ...local,
    provider: 'builtin_haversine',
  };
}
