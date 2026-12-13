import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, MapPin } from 'lucide-react';
import { decodePolyline, loadGoogleMapsScript, resolveGoogleMapsApiKey } from '../utils/googleMapsLoader';

const DEFAULT_CENTER = { lat: 13.7563, lng: 100.5018 };

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function GoogleMapView({
  vehicles = [],
  stops = [],
  selectedVehicleId = null,
  overviewPolyline = null,
  pickable = false,
  pickedLocation = null,
  onPickLocation = null,
  heightClass = 'h-80',
  showFallbackNotice = true,
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const overlaysRef = useRef([]);
  const infoWindowRef = useRef(null);

  const [sdkState, setSdkState] = useState({ status: 'loading', error: '' });

  // Determine best center for embed fallback & initial map view
  const focusPoint = useMemo(() => {
    if (pickedLocation?.lat != null && pickedLocation?.lng != null) {
      return { lat: Number(pickedLocation.lat), lng: Number(pickedLocation.lng), label: 'ตำแหน่งปลายทาง' };
    }
    const selVehicle = vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0];
    if (selVehicle?.current_lat != null && selVehicle?.current_lng != null) {
      return {
        lat: Number(selVehicle.current_lat),
        lng: Number(selVehicle.current_lng),
        label: selVehicle.plate_number || 'รถขนส่ง',
      };
    }
    const firstStop = stops[0];
    if (firstStop?.receiver_lat != null && firstStop?.receiver_lng != null) {
      return {
        lat: Number(firstStop.receiver_lat),
        lng: Number(firstStop.receiver_lng),
        label: firstStop.tracking_number || 'จุดส่งพัสดุ',
      };
    }
    return { ...DEFAULT_CENTER, label: 'กรุงเทพมหานคร' };
  }, [vehicles, stops, selectedVehicleId, pickedLocation]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { apiKey } = await resolveGoogleMapsApiKey();
        if (!apiKey) {
          if (!cancelled) setSdkState({ status: 'fallback', error: '' });
          return;
        }
        await loadGoogleMapsScript(apiKey);
        if (!cancelled) setSdkState({ status: 'ready', error: '' });
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'LOAD_ERROR';
          setSdkState({
            status: 'fallback',
            error: msg === 'GOOGLE_MAPS_AUTH_FAILED' ? 'API Key ไม่ถูกต้องหรือยังไม่ได้เปิดใช้งาน Maps JavaScript API' : '',
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Initialize map and render markers / polyline whenever data changes
  useEffect(() => {
    if (sdkState.status !== 'ready' || !mapContainerRef.current || !window.google?.maps) return;
    const gmaps = window.google.maps;

    if (!mapInstanceRef.current) {
      mapInstanceRef.current = new gmaps.Map(mapContainerRef.current, {
        center: { lat: focusPoint.lat, lng: focusPoint.lng },
        zoom: 12,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
      });
      infoWindowRef.current = new gmaps.InfoWindow();
    }

    const map = mapInstanceRef.current;

    // Clear previous overlays
    overlaysRef.current.forEach((ov) => ov.setMap(null));
    overlaysRef.current = [];

    const bounds = new gmaps.LatLngBounds();
    let pointCount = 0;

    // Render vehicles
    vehicles.forEach((v) => {
      if (v.current_lat == null || v.current_lng == null) return;
      const pos = { lat: Number(v.current_lat), lng: Number(v.current_lng) };
      const isSelected = selectedVehicleId != null && v.id === selectedVehicleId;

      const marker = new gmaps.Marker({
        position: pos,
        map,
        title: `${v.plate_number} (${v.driver_name || 'ยังไม่ระบุคนขับ'})`,
        label: {
          text: '🚚',
          fontSize: '14px',
        },
        icon: {
          path: gmaps.SymbolPath.CIRCLE,
          scale: isSelected ? 16 : 13,
          fillColor: isSelected ? '#0f766e' : '#0d9488',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 2.5,
        },
        zIndex: isSelected ? 30 : 20,
      });

      marker.addListener('click', () => {
        const html = `
          <div style="font-family: 'IBM Plex Sans Thai', sans-serif; min-width: 180px; padding: 2px;">
            <div style="font-weight: 700; color: #0f172a; font-size: 13px;">${escapeHtml(v.plate_number)}</div>
            <div style="color: #475569; font-size: 12px; margin-top: 2px;">คนขับ: ${escapeHtml(v.driver_name || '-')}</div>
            <div style="color: #0f766e; font-size: 11px; margin-top: 4px; font-weight: 600;">
              ${v.status === 'on_route' ? 'กำลังวิ่งงาน' : 'พร้อมใช้งาน'} • ${v.active_orders_count ?? v.pending_stops ?? 0} จุดส่ง
            </div>
          </div>
        `;
        infoWindowRef.current.setContent(html);
        infoWindowRef.current.open(map, marker);
      });

      overlaysRef.current.push(marker);
      bounds.extend(pos);
      pointCount++;
    });

    // Render delivery stops
    stops.forEach((s, idx) => {
      const lat = s.receiver_lat ?? s.lat;
      const lng = s.receiver_lng ?? s.lng;
      if (lat == null || lng == null) return;
      const pos = { lat: Number(lat), lng: Number(lng) };
      const seqLabel = String(s.route_sequence ?? idx + 1);

      const marker = new gmaps.Marker({
        position: pos,
        map,
        title: `${s.tracking_number || ''} - ${s.receiver_name || ''}`,
        label: {
          text: seqLabel,
          color: '#0f172a',
          fontWeight: '700',
          fontSize: '11px',
        },
        icon: {
          path: gmaps.SymbolPath.CIRCLE,
          scale: 11,
          fillColor: '#f59e0b',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 2,
        },
        zIndex: 10,
      });

      marker.addListener('click', () => {
        const navUrl = `https://www.google.com/maps/dir/?api=1&destination=${pos.lat},${pos.lng}`;
        const html = `
          <div style="font-family: 'IBM Plex Sans Thai', sans-serif; max-width: 220px; padding: 2px;">
            <div style="font-weight: 700; color: #0f766e; font-size: 12px;">#${escapeHtml(seqLabel)} • ${escapeHtml(s.tracking_number || 'พัสดุ')}</div>
            <div style="font-weight: 600; color: #0f172a; font-size: 13px; margin-top: 2px;">${escapeHtml(s.receiver_name || '')}</div>
            <div style="color: #475569; font-size: 11px; margin-top: 2px;">${escapeHtml(s.receiver_address || '')}</div>
            <a href="${navUrl}" target="_blank" rel="noreferrer" style="display: inline-block; margin-top: 6px; color: #0284c7; font-size: 11px; font-weight: 600; text-decoration: none;">
              นำทางด้วย Google Maps →
            </a>
          </div>
        `;
        infoWindowRef.current.setContent(html);
        infoWindowRef.current.open(map, marker);
      });

      overlaysRef.current.push(marker);
      bounds.extend(pos);
      pointCount++;
    });

    // Render picked location pin (for Order form)
    if (pickedLocation?.lat != null && pickedLocation?.lng != null) {
      const pos = { lat: Number(pickedLocation.lat), lng: Number(pickedLocation.lng) };
      const pin = new gmaps.Marker({
        position: pos,
        map,
        draggable: Boolean(pickable),
        title: 'พิกัดปลายทางที่เลือก',
      });
      if (pickable && onPickLocation) {
        pin.addListener('dragend', (ev) => {
          if (ev.latLng) {
            onPickLocation({
              lat: Number(ev.latLng.lat().toFixed(6)),
              lng: Number(ev.latLng.lng().toFixed(6)),
            });
          }
        });
      }
      overlaysRef.current.push(pin);
      bounds.extend(pos);
      pointCount++;
    }

    // Render route polyline (from Google Directions overview_polyline or ordered stops)
    let pathPoints = [];
    if (overviewPolyline) {
      pathPoints = decodePolyline(overviewPolyline);
    } else if (selectedVehicleId != null && stops.length > 0) {
      const selV = vehicles.find((v) => v.id === selectedVehicleId);
      const vehicleStops = stops
        .filter((s) => s.vehicle_id === selectedVehicleId || s.vehicle_id == null)
        .sort((a, b) => (a.route_sequence ?? 999) - (b.route_sequence ?? 999));
      if (selV && vehicleStops.length > 0) {
        pathPoints = [
          { lat: Number(selV.current_lat), lng: Number(selV.current_lng) },
          ...vehicleStops.map((s) => ({ lat: Number(s.receiver_lat ?? s.lat), lng: Number(s.receiver_lng ?? s.lng) })),
        ];
      }
    }

    if (pathPoints.length >= 2) {
      const polyline = new gmaps.Polyline({
        path: pathPoints,
        geodesic: true,
        strokeColor: '#0f766e',
        strokeOpacity: 0.85,
        strokeWeight: 4,
        map,
      });
      overlaysRef.current.push(polyline);
      pathPoints.forEach((pt) => bounds.extend(pt));
    }

    // Click-to-pick listener
    let clickListener = null;
    if (pickable && onPickLocation) {
      clickListener = map.addListener('click', (ev) => {
        if (ev.latLng) {
          onPickLocation({
            lat: Number(ev.latLng.lat().toFixed(6)),
            lng: Number(ev.latLng.lng().toFixed(6)),
          });
        }
      });
    }

    // Fit map bounds neatly
    if (pointCount > 1) {
      map.fitBounds(bounds, 48);
    } else if (pointCount === 1) {
      map.setCenter({ lat: focusPoint.lat, lng: focusPoint.lng });
      map.setZoom(14);
    }

    return () => {
      if (clickListener && gmaps.event) {
        gmaps.event.removeListener(clickListener);
      }
    };
  }, [sdkState.status, vehicles, stops, selectedVehicleId, overviewPolyline, pickable, pickedLocation, onPickLocation, focusPoint]);

  if (sdkState.status === 'ready') {
    return (
      <div className={`relative w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 ${heightClass}`}>
        <div ref={mapContainerRef} className="h-full w-full" />
        <div className="pointer-events-none absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-lg bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-teal-800 shadow-sm backdrop-blur">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Google Maps JS API (Live)
          {pickable && <span className="text-slate-500">• คลิกบนแผนที่เพื่อปักหมุด</span>}
        </div>
      </div>
    );
  }

  // Graceful fallback: Google Maps Embed iframe + external open button
  const embedSrc = `https://maps.google.com/maps?q=${focusPoint.lat},${focusPoint.lng}&z=13&output=embed`;
  const externalUrl = `https://www.google.com/maps/search/?api=1&query=${focusPoint.lat},${focusPoint.lng}`;

  return (
    <div className={`relative w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 ${heightClass}`}>
      <iframe
        title="Google Maps View"
        className="h-full w-full border-0"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        src={embedSrc}
      />

      {showFallbackNotice && (
        <div className="absolute left-2.5 top-2.5 flex max-w-[85%] flex-wrap items-center gap-2 rounded-lg bg-slate-900/85 px-2.5 py-1.5 text-[11px] text-white shadow backdrop-blur">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>
            {sdkState.error
              ? sdkState.error
              : `โหมด Google Maps Embed (${focusPoint.label}) — ใส่ API Key ในหน้าเชื่อมต่อระบบเพื่อเปิดหมุดและเส้นทางแบบโต้ตอบ`}
          </span>
        </div>
      )}

      <a
        href={externalUrl}
        target="_blank"
        rel="noreferrer"
        className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-slate-800 shadow hover:bg-white"
      >
        <ExternalLink className="h-3.5 w-3.5 text-teal-700" /> เปิดใน Google Maps
      </a>
    </div>
  );
}
