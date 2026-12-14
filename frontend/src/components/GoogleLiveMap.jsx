import React, { useEffect, useRef, useState } from 'react';

let googleMapsLoaderPromise = null;

function loadGoogleMapsScript(apiKey) {
  if (window.google?.maps) return Promise.resolve(window.google.maps);
  if (googleMapsLoaderPromise) return googleMapsLoaderPromise;

  googleMapsLoaderPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&language=th&region=TH`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.google.maps);
    script.onerror = () => {
      googleMapsLoaderPromise = null;
      reject(new Error('ไม่สามารถโหลด Google Maps JS API ได้'));
    };
    document.head.appendChild(script);
  });

  return googleMapsLoaderPromise;
}

export function GoogleLiveMap({ apiKey, vehicles, activeStops, selectedVehicleId }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const overlaysRef = useRef([]);
  const [loadError, setLoadError] = useState('');
  const [ready, setReady] = useState(false);

  const effectiveKey = apiKey || import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const focusedVehicle = vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0];
  const centerLat = focusedVehicle?.current_lat ?? 13.7563;
  const centerLng = focusedVehicle?.current_lng ?? 100.5018;

  useEffect(() => {
    if (!effectiveKey) return;
    let cancelled = false;
    loadGoogleMapsScript(effectiveKey)
      .then((maps) => {
        if (cancelled || !mapContainerRef.current) return;
        if (!mapInstanceRef.current) {
          mapInstanceRef.current = new maps.Map(mapContainerRef.current, {
            center: { lat: centerLat, lng: centerLng },
            zoom: 12,
            mapTypeControl: false,
            streetViewControl: false,
          });
        }
        setReady(true);
        setLoadError('');
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveKey]);

  useEffect(() => {
    const maps = window.google?.maps;
    const map = mapInstanceRef.current;
    if (!ready || !maps || !map) return;

    // Clear previous markers & polylines
    overlaysRef.current.forEach((o) => o.setMap(null));
    overlaysRef.current = [];

    const infoWindow = new maps.InfoWindow();
    const bounds = new maps.LatLngBounds();
    let hasPoints = false;

    // Render Vehicle Markers
    vehicles.forEach((v) => {
      const pos = { lat: Number(v.current_lat), lng: Number(v.current_lng) };
      bounds.extend(pos);
      hasPoints = true;
      const marker = new maps.Marker({
        position: pos,
        map,
        title: `${v.plate_number} (${v.driver_name || 'ยังไม่ระบุคนขับ'})`,
        label: { text: '🚚', fontSize: '16px' },
      });
      marker.addListener('click', () => {
        infoWindow.setContent(
          `<div style="font-family:sans-serif;font-size:12px">
            <strong>${v.plate_number}</strong><br/>
            คนขับ: ${v.driver_name || '-'}<br/>
            โซน: ${v.zone_code} | สถานะ: ${v.status}
          </div>`
        );
        infoWindow.open(map, marker);
      });
      overlaysRef.current.push(marker);
    });

    // Render Delivery Stop Markers
    activeStops.forEach((s) => {
      const pos = { lat: Number(s.receiver_lat), lng: Number(s.receiver_lng) };
      bounds.extend(pos);
      hasPoints = true;
      const marker = new maps.Marker({
        position: pos,
        map,
        title: `${s.tracking_number} - ${s.receiver_name}`,
        label: {
          text: String(s.route_sequence ?? '•'),
          color: '#0f172a',
          fontWeight: 'bold',
          fontSize: '12px',
        },
        icon: {
          path: maps.SymbolPath.CIRCLE,
          scale: 11,
          fillColor: '#f59e0b',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 2,
        },
      });
      marker.addListener('click', () => {
        infoWindow.setContent(
          `<div style="font-family:sans-serif;font-size:12px">
            <strong>#${s.route_sequence ?? '-'} ${s.tracking_number}</strong><br/>
            ผู้รับ: ${s.receiver_name}<br/>
            ${s.receiver_address}
          </div>`
        );
        infoWindow.open(map, marker);
      });
      overlaysRef.current.push(marker);
    });

    // Draw route polyline for selected vehicle
    if (focusedVehicle) {
      const vehicleStops = activeStops
        .filter((s) => s.vehicle_id === focusedVehicle.id)
        .sort((a, b) => (a.route_sequence ?? 999) - (b.route_sequence ?? 999));
      if (vehicleStops.length > 0) {
        const path = [
          { lat: Number(focusedVehicle.current_lat), lng: Number(focusedVehicle.current_lng) },
          ...vehicleStops.map((s) => ({ lat: Number(s.receiver_lat), lng: Number(s.receiver_lng) })),
        ];
        const line = new maps.Polyline({
          path,
          geodesic: true,
          strokeColor: '#0f766e',
          strokeOpacity: 0.9,
          strokeWeight: 3.5,
          map,
        });
        overlaysRef.current.push(line);
      }
    }

    if (hasPoints) {
      map.fitBounds(bounds, 48);
    }
  }, [ready, vehicles, activeStops, selectedVehicleId]);

  // Fallback to Google Maps Embed when no API Key is set yet
  if (!effectiveKey || loadError) {
    return (
      <div className="space-y-2">
        <div className="relative h-80 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
          <iframe
            title="Google Maps Live Vehicle"
            className="h-full w-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            src={`https://maps.google.com/maps?q=${centerLat},${centerLng}&z=13&output=embed`}
          />
        </div>
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-900">
          {loadError
            ? `ไม่สามารถโหลด Google Maps JS API (${loadError}) — กำลังแสดงแผนที่ Embed แทน`
            : 'กำลังแสดง Google Maps โหมด Embed — ใส่ GOOGLE_MAPS_API_KEY ใน backend/.env เพื่อเปิดหมุดรถทุกคัน + เส้นทาง Polyline แบบเต็มรูปแบบ'}
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-80 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
      <div ref={mapContainerRef} className="h-full w-full" />
    </div>
  );
}
