export const ZONES = {
  'BKK-C': {
    code: 'BKK-C',
    name: 'กรุงเทพฯ ชั้นใน (Central Bangkok)',
    baseFee: 45,
    perKgFee: 12,
    centerLat: 13.7563,
    centerLng: 100.5018,
  },
  'BKK-N': {
    code: 'BKK-N',
    name: 'กรุงเทพฯ เหนือ / ดอนเมือง',
    baseFee: 55,
    perKgFee: 14,
    centerLat: 13.8805,
    centerLng: 100.5945,
  },
  'BKK-E': {
    code: 'BKK-E',
    name: 'กรุงเทพฯ ตะวันออก / บางนา',
    baseFee: 55,
    perKgFee: 14,
    centerLat: 13.6682,
    centerLng: 100.6347,
  },
  'BKK-S': {
    code: 'BKK-S',
    name: 'ธนบุรี / พระราม 2',
    baseFee: 55,
    perKgFee: 14,
    centerLat: 13.6899,
    centerLng: 100.4648,
  },
  NONTHABURI: {
    code: 'NONTHABURI',
    name: 'นนทบุรี',
    baseFee: 65,
    perKgFee: 15,
    centerLat: 13.8591,
    centerLng: 100.5217,
  },
  SAMUTPRAKARN: {
    code: 'SAMUTPRAKARN',
    name: 'สมุทรปราการ',
    baseFee: 65,
    perKgFee: 15,
    centerLat: 13.5991,
    centerLng: 100.5998,
  },
  CHONBURI: {
    code: 'CHONBURI',
    name: 'ชลบุรี / EEC',
    baseFee: 110,
    perKgFee: 20,
    centerLat: 13.3611,
    centerLng: 100.9847,
  },
};

export function calculateShippingFee({ weightKg, volumeCm3, zoneCode, codAmount, distanceKm }) {
  const zone = ZONES[zoneCode] ?? ZONES['BKK-C'];
  const actualWeight = Math.max(0.1, Number(weightKg) || 1);
  const volumetricWeight = volumeCm3 ? volumeCm3 / 5000 : 0;
  const chargeableWeightKg = Number(Math.max(actualWeight, volumetricWeight).toFixed(2));

  const baseFee = zone.baseFee;
  const extraKg = Math.max(0, Math.ceil(chargeableWeightKg - 1));
  const weightFee = extraKg * zone.perKgFee;
  const distanceFee = distanceKm ? Math.round(Math.max(0, distanceKm - 5) * 4) : 0;
  const codFee = codAmount && codAmount > 0 ? Math.max(15, Math.round(codAmount * 0.02)) : 0;
  const totalFee = baseFee + weightFee + distanceFee + codFee;

  return {
    chargeableWeightKg,
    baseFee,
    weightFee,
    distanceFee,
    codFee,
    totalFee,
  };
}

export function generateTrackingNumber() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `SR-${y}${m}${d}-${rand}`;
}

export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function optimizeStopSequence(startLat, startLng, stops) {
  const remaining = [...stops];
  const ordered = [];
  let curLat = startLat;
  let curLng = startLng;
  let totalDistanceKm = 0;

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const dist = haversineKm(curLat, curLng, remaining[i].lat, remaining[i].lng);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    const [next] = remaining.splice(bestIdx, 1);
    ordered.push(next);
    totalDistanceKm += bestDist;
    curLat = next.lat;
    curLng = next.lng;
  }

  return {
    ordered,
    totalDistanceKm: Number(totalDistanceKm.toFixed(2)),
  };
}
