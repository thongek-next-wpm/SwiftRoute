import { haversineKm, optimizeStopSequence, ZONES } from '../utils/pricing.js';

function getApiKey() {
  return String(process.env.GOOGLE_MAPS_API_KEY || '').trim();
}

function getBrowserApiKey() {
  return String(process.env.GOOGLE_MAPS_BROWSER_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '').trim();
}

export function getMapsConfigStatus() {
  const apiKey = getApiKey();
  const browserKey = getBrowserApiKey();
  return {
    provider: apiKey ? 'google_maps' : 'builtin_haversine',
    configured: Boolean(apiKey),
    has_browser_key: Boolean(browserKey),
    capabilities: [
      'directions_optimization',
      'geocoding',
      'distance_matrix',
      'interactive_js_map',
    ],
  };
}

export function getPublicMapsConfig() {
  const browserKey = getBrowserApiKey();
  return {
    configured: Boolean(getApiKey()),
    browser_api_key: browserKey || null,
    provider: getApiKey() ? 'google_maps' : 'builtin_haversine',
    default_center: { lat: 13.7563, lng: 100.5018 },
  };
}

function inferZoneFromAddress(address, fallbackZoneCode = 'BKK-C') {
  const text = String(address || '').toLowerCase();
  if (text.includes('ชลบุรี') || text.includes('พัทยา') || text.includes('ศรีราชา') || text.includes('chonburi')) {
    return ZONES.CHONBURI;
  }
  if (text.includes('นนทบุรี') || text.includes('ปากเกร็ด') || text.includes('nonthaburi')) {
    return ZONES.NONTHABURI;
  }
  if (text.includes('สมุทรปราการ') || text.includes('บางพลี') || text.includes('samut')) {
    return ZONES.SAMUTPRAKARN;
  }
  if (text.includes('ดอนเมือง') || text.includes('ลาดพร้าว') || text.includes('รังสิต') || text.includes('หลักสี่')) {
    return ZONES['BKK-N'];
  }
  if (text.includes('บางนา') || text.includes('ลาดกระบัง') || text.includes('ศรีนครินทร์') || text.includes('อ่อนนุช')) {
    return ZONES['BKK-E'];
  }
  if (text.includes('พระราม 2') || text.includes('ธนบุรี') || text.includes('บางแค') || text.includes('ราษฎร์บูรณะ')) {
    return ZONES['BKK-S'];
  }
  return ZONES[fallbackZoneCode] ?? ZONES['BKK-C'];
}

/**
 * Geocode a Thai/English address using Google Maps Geocoding API when GOOGLE_MAPS_API_KEY is set,
 * falling back to zone center inference.
 */
export async function geocodeAddress(address, fallbackZoneCode = 'BKK-C') {
  const cleanAddress = String(address || '').trim();
  const apiKey = getApiKey();

  if (apiKey && cleanAddress) {
    try {
      const url =
        `https://maps.googleapis.com/maps/api/geocode/json` +
        `?address=${encodeURIComponent(cleanAddress)}` +
        `&language=th&region=th&key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'OK' && data.results?.[0]) {
          const top = data.results[0];
          const loc = top.geometry?.location;
          if (loc && typeof loc.lat === 'number' && typeof loc.lng === 'number') {
            return {
              lat: Number(loc.lat.toFixed(6)),
              lng: Number(loc.lng.toFixed(6)),
              formatted_address: top.formatted_address || cleanAddress,
              place_id: top.place_id || null,
              provider: 'google_maps',
            };
          }
        }
      }
    } catch {
      // Fall back to zone inference
    }
  }

  const zone = inferZoneFromAddress(cleanAddress, fallbackZoneCode);
  return {
    lat: Number((zone.centerLat + (Math.random() - 0.5) * 0.015).toFixed(6)),
    lng: Number((zone.centerLng + (Math.random() - 0.5) * 0.015).toFixed(6)),
    formatted_address: cleanAddress || zone.name,
    place_id: null,
    zone_code: zone.code,
    provider: 'builtin_fallback',
  };
}

/**
 * Calculate road distance & travel time using Google Maps Distance Matrix API,
 * falling back to Haversine straight-line estimate.
 */
export async function calculateDistanceMatrix(origin, destination) {
  const apiKey = getApiKey();
  const originStr = typeof origin === 'string' ? origin : `${origin.lat},${origin.lng}`;
  const destStr = typeof destination === 'string' ? destination : `${destination.lat},${destination.lng}`;

  if (apiKey && originStr && destStr) {
    try {
      const url =
        `https://maps.googleapis.com/maps/api/distancematrix/json` +
        `?origins=${encodeURIComponent(originStr)}` +
        `&destinations=${encodeURIComponent(destStr)}` +
        `&mode=driving&language=th&region=th&key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const el = data.rows?.[0]?.elements?.[0];
        if (data.status === 'OK' && el?.status === 'OK') {
          const distanceKm = Number(((el.distance?.value || 0) / 1000).toFixed(2));
          const durationMin = Math.max(1, Math.round((el.duration?.value || 0) / 60));
          return {
            distance_km: distanceKm,
            distance_text: el.distance?.text || `${distanceKm} กม.`,
            duration_min: durationMin,
            duration_text: el.duration?.text || `${durationMin} นาที`,
            provider: 'google_maps',
          };
        }
      }
    } catch {
      // Fall back to Haversine
    }
  }

  if (
    typeof origin === 'object' &&
    typeof destination === 'object' &&
    origin?.lat != null &&
    destination?.lat != null
  ) {
    const rawKm = haversineKm(Number(origin.lat), Number(origin.lng), Number(destination.lat), Number(destination.lng));
    // Approximate road distance factor (1.28x straight line)
    const distanceKm = Number((rawKm * 1.28).toFixed(2));
    const durationMin = Math.max(5, Math.round((distanceKm / 32) * 60));
    return {
      distance_km: distanceKm,
      distance_text: `${distanceKm} กม. (ประมาณ)`,
      duration_min: durationMin,
      duration_text: `${durationMin} นาที (ประมาณ)`,
      provider: 'builtin_haversine',
    };
  }

  return {
    distance_km: 0,
    distance_text: '0 กม.',
    duration_min: 0,
    duration_text: '0 นาที',
    provider: 'builtin_haversine',
  };
}

/**
 * Optimize stop sequence using Google Maps Directions API (optimize:true) when GOOGLE_MAPS_API_KEY is set,
 * returning ordered stops, total distance, ETA duration, leg details, and overview polyline.
 * Falls back to local Haversine nearest-neighbor algorithm (#12).
 */
export async function optimizeRouteWithMaps(startLat, startLng, stops) {
  if (stops.length === 0) {
    return {
      ordered: [],
      totalDistanceKm: 0,
      totalDurationMin: 0,
      overviewPolyline: null,
      legs: [],
      provider: 'builtin_haversine',
    };
  }

  const apiKey = getApiKey();
  if (apiKey && stops.length <= 24) {
    try {
      const origin = `${startLat},${startLng}`;
      let url;
      let orderedCandidate = stops;

      if (stops.length === 1) {
        const dest = `${stops[0].lat},${stops[0].lng}`;
        url =
          `https://maps.googleapis.com/maps/api/directions/json` +
          `?origin=${encodeURIComponent(origin)}` +
          `&destination=${encodeURIComponent(dest)}` +
          `&mode=driving&language=th&region=th&key=${encodeURIComponent(apiKey)}`;
      } else {
        // Choose the stop farthest from origin as the final destination, optimize all intermediate stops
        let farthestIdx = stops.length - 1;
        let maxDist = -1;
        stops.forEach((s, idx) => {
          const d = haversineKm(startLat, startLng, s.lat, s.lng);
          if (d > maxDist) {
            maxDist = d;
            farthestIdx = idx;
          }
        });

        const destStop = stops[farthestIdx];
        const intermediateStops = stops.filter((_, idx) => idx !== farthestIdx);
        const destination = `${destStop.lat},${destStop.lng}`;
        const waypoints = intermediateStops.map((s) => `${s.lat},${s.lng}`).join('|');

        url =
          `https://maps.googleapis.com/maps/api/directions/json` +
          `?origin=${encodeURIComponent(origin)}` +
          `&destination=${encodeURIComponent(destination)}` +
          `&waypoints=optimize:true|${encodeURIComponent(waypoints)}` +
          `&mode=driving&language=th&region=th&key=${encodeURIComponent(apiKey)}`;

        orderedCandidate = { intermediateStops, destStop };
      }

      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'OK' && data.routes?.[0]) {
          const route = data.routes[0];
          let ordered;
          if (stops.length === 1) {
            ordered = [...stops];
          } else {
            const { intermediateStops, destStop } = orderedCandidate;
            const orderIndices = route.waypoint_order || intermediateStops.map((_, i) => i);
            ordered = [...orderIndices.map((idx) => intermediateStops[idx]).filter(Boolean), destStop];
          }

          const rawLegs = route.legs || [];
          const totalMeters = rawLegs.reduce((sum, leg) => sum + (leg.distance?.value || 0), 0);
          const totalSeconds = rawLegs.reduce((sum, leg) => sum + (leg.duration?.value || 0), 0);
          const legs = rawLegs.map((leg, idx) => ({
            stop_index: idx + 1,
            distance_km: Number(((leg.distance?.value || 0) / 1000).toFixed(2)),
            distance_text: leg.distance?.text || '',
            duration_min: Math.max(1, Math.round((leg.duration?.value || 0) / 60)),
            duration_text: leg.duration?.text || '',
            start_address: leg.start_address || '',
            end_address: leg.end_address || '',
          }));

          return {
            ordered,
            totalDistanceKm: Number((totalMeters / 1000).toFixed(2)),
            totalDurationMin: Math.max(1, Math.round(totalSeconds / 60)),
            overviewPolyline: route.overview_polyline?.points || null,
            legs,
            provider: 'google_maps',
          };
        }
      }
    } catch {
      // Fall back to local optimizer
    }
  }

  const local = optimizeStopSequence(startLat, startLng, stops);
  const approxDurationMin = Math.max(5, Math.round((local.totalDistanceKm / 30) * 60));
  return {
    ...local,
    totalDurationMin: approxDurationMin,
    overviewPolyline: null,
    legs: [],
    provider: 'builtin_haversine',
  };
}

/**
 * Get route directions polyline & ETA for a sequence of stops without reordering.
 */
export async function getRouteDirections(origin, stops) {
  if (!stops || stops.length === 0) {
    return { totalDistanceKm: 0, totalDurationMin: 0, overviewPolyline: null, legs: [], provider: 'builtin_haversine' };
  }

  const apiKey = getApiKey();
  if (apiKey && stops.length <= 24) {
    try {
      const originStr = `${origin.lat},${origin.lng}`;
      const destStop = stops[stops.length - 1];
      const destStr = `${destStop.lat},${destStop.lng}`;
      const intermediate = stops.slice(0, -1);
      const wpParam =
        intermediate.length > 0
          ? `&waypoints=${encodeURIComponent(intermediate.map((s) => `${s.lat},${s.lng}`).join('|'))}`
          : '';

      const url =
        `https://maps.googleapis.com/maps/api/directions/json` +
        `?origin=${encodeURIComponent(originStr)}` +
        `&destination=${encodeURIComponent(destStr)}${wpParam}` +
        `&mode=driving&language=th&region=th&key=${encodeURIComponent(apiKey)}`;

      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'OK' && data.routes?.[0]) {
          const route = data.routes[0];
          const rawLegs = route.legs || [];
          const totalMeters = rawLegs.reduce((sum, leg) => sum + (leg.distance?.value || 0), 0);
          const totalSeconds = rawLegs.reduce((sum, leg) => sum + (leg.duration?.value || 0), 0);
          return {
            totalDistanceKm: Number((totalMeters / 1000).toFixed(2)),
            totalDurationMin: Math.max(1, Math.round(totalSeconds / 60)),
            overviewPolyline: route.overview_polyline?.points || null,
            legs: rawLegs.map((leg, idx) => ({
              stop_index: idx + 1,
              distance_km: Number(((leg.distance?.value || 0) / 1000).toFixed(2)),
              distance_text: leg.distance?.text || '',
              duration_min: Math.max(1, Math.round((leg.duration?.value || 0) / 60)),
              duration_text: leg.duration?.text || '',
            })),
            provider: 'google_maps',
          };
        }
      }
    } catch {
      // Fall back
    }
  }

  let curLat = Number(origin.lat);
  let curLng = Number(origin.lng);
  let totalKm = 0;
  for (const s of stops) {
    totalKm += haversineKm(curLat, curLng, Number(s.lat), Number(s.lng));
    curLat = Number(s.lat);
    curLng = Number(s.lng);
  }
  const roundedKm = Number(totalKm.toFixed(2));
  return {
    totalDistanceKm: roundedKm,
    totalDurationMin: Math.max(5, Math.round((roundedKm / 30) * 60)),
    overviewPolyline: null,
    legs: [],
    provider: 'builtin_haversine',
  };
}

/**
 * Test live connectivity to Google Maps API with the configured key.
 */
export async function testGoogleMapsConnection() {
  const apiKey = getApiKey();
  if (!apiKey) {
    return {
      ok: false,
      status: 'NOT_CONFIGURED',
      message: 'ยังไม่ได้ตั้งค่า GOOGLE_MAPS_API_KEY ในไฟล์ backend/.env (ระบบกำลังใช้โหมด Fallback: Haversine + Embed)',
    };
  }

  try {
    const url =
      `https://maps.googleapis.com/maps/api/geocode/json` +
      `?address=${encodeURIComponent('อนุสาวรีย์ชัยสมรภูมิ กรุงเทพมหานคร')}` +
      `&language=th&region=th&key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.status === 'OK' && data.results?.[0]) {
      return {
        ok: true,
        status: 'OK',
        message: 'เชื่อมต่อ Google Maps Platform API สำเร็จ!',
        sample_result: {
          formatted_address: data.results[0].formatted_address,
          location: data.results[0].geometry?.location,
        },
      };
    }
    return {
      ok: false,
      status: data.status || 'ERROR',
      message: data.error_message || `Google Maps API ตอบกลับสถานะ: ${data.status}`,
    };
  } catch (err) {
    return {
      ok: false,
      status: 'NETWORK_ERROR',
      message: err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อ Google Maps API ได้',
    };
  }
}
