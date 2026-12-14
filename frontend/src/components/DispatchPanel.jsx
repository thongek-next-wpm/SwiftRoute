import React, { useEffect, useState } from 'react';
<<<<<<< Updated upstream
import { Truck, Route, MapPin, AlertTriangle, RefreshCw, CheckSquare, Navigation } from 'lucide-react';
import { apiFetch } from '../api';
import { GoogleMapView } from './GoogleMapView';
=======
import { Truck, Route, MapPin, AlertTriangle, RefreshCw, CheckSquare, ExternalLink, Radio, Play, Square } from 'lucide-react';
import { apiFetch, getStoredToken } from '../api';
import { GoogleLiveMap } from './GoogleLiveMap';
>>>>>>> Stashed changes

export function DispatchPanel() {
  const [vehicles, setVehicles] = useState([]);
  const [orders, setOrders] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [selectedOrderIds, setSelectedOrderIds] = useState([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState(1);
  const [selectedDriverId, setSelectedDriverId] = useState(2);
  const [optResult, setOptResult] = useState(null);
  const [mapView, setMapView] = useState('gmaps');
<<<<<<< Updated upstream
=======
  const [mapsConfig, setMapsConfig] = useState({ configured: false, api_key: '', provider: 'builtin_haversine' });
  const [sseConnected, setSseConnected] = useState(false);
  const [simulating, setSimulating] = useState(false);
>>>>>>> Stashed changes
  const [message, setMessage] = useState('');
  const [lastSync, setLastSync] = useState(new Date().toLocaleTimeString('th-TH'));

  const loadAll = async () => {
    const [vRes, oRes, dRes, mRes] = await Promise.all([
      apiFetch('/dispatch/vehicles'),
      apiFetch('/orders'),
      apiFetch('/auth/drivers'),
      apiFetch('/dispatch/maps-config').catch(() => ({ configured: false, api_key: '', provider: 'builtin_haversine' })),
    ]);
    setVehicles(vRes.vehicles);
    setOrders(oRes.orders);
    setDrivers(dRes.drivers);
    setMapsConfig(mRes);
    setLastSync(new Date().toLocaleTimeString('th-TH'));
  };

  useEffect(() => {
    void loadAll();
    const token = getStoredToken();
    if (!token) return;

    // Real-time Server-Sent Events (SSE) subscription for instant GPS updates
    const es = new EventSource(`/api/dispatch/live-stream?token=${encodeURIComponent(token)}`);
    es.addEventListener('connected', () => setSseConnected(true));
    es.addEventListener('vehicle_location', (ev) => {
      try {
        const update = JSON.parse(ev.data);
        setVehicles((prev) =>
          prev.map((v) =>
            v.id === update.vehicle_id
              ? {
                  ...v,
                  current_lat: update.lat,
                  current_lng: update.lng,
                  speed_kmh: update.speed_kmh,
                  updated_at: update.updated_at,
                }
              : v
          )
        );
        setLastSync(new Date().toLocaleTimeString('th-TH'));
      } catch {
        // ignore malformed event
      }
    });
    es.onerror = () => setSseConnected(false);

    return () => {
      es.close();
      setSseConnected(false);
    };
  }, []);

  useEffect(() => {
    if (!simulating) return;
    const timer = setInterval(() => {
      void apiFetch('/dispatch/simulate-step', { method: 'POST' }).catch(() => {});
    }, 2500);
    return () => clearInterval(timer);
  }, [simulating]);

  const toggleOrder = (id) => {
    setSelectedOrderIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleAssign = async () => {
    if (selectedOrderIds.length === 0) return;
    setMessage('');
    try {
      const res = await apiFetch('/dispatch/assign', {
        method: 'POST',
        body: JSON.stringify({
          order_ids: selectedOrderIds,
          vehicle_id: selectedVehicleId,
          driver_id: selectedDriverId,
        }),
      });
      setMessage(`มอบหมายงาน ${res.assigned_count} รายการเรียบร้อย`);
      setSelectedOrderIds([]);
      await loadAll();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'มอบหมายงานไม่สำเร็จ');
    }
  };

  const handleOptimize = async () => {
    setMessage('');
    try {
      const res = await apiFetch('/dispatch/optimize', {
        method: 'POST',
        body: JSON.stringify({ vehicle_id: selectedVehicleId }),
      });
      setOptResult(res);
      const etaText = res.total_duration_min ? ` • เวลาประมาณ ${res.total_duration_min} นาที` : '';
      const providerLabel = res.provider === 'google_maps' ? 'Google Directions API' : 'Haversine Local';
      setMessage(`จัดเรียงลำดับจุดส่งแล้ว (${providerLabel}) รวมระยะทาง ${res.total_distance_km} กม.${etaText}`);
      await loadAll();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'จัดเส้นทางไม่สำเร็จ');
    }
  };

  const pendingOrders = orders.filter((o) => ['created', 'in_warehouse', 'sorted'].includes(o.status));
  const activeStops = orders.filter((o) => ['assigned', 'out_for_delivery'].includes(o.status));

  const minLat = 13.35,
    maxLat = 13.95,
    minLng = 100.4,
    maxLng = 101.02;
  const project = (lat, lng) => {
    const x = Math.max(6, Math.min(94, ((lng - minLng) / (maxLng - minLng)) * 100));
    const y = Math.max(8, Math.min(92, (1 - (lat - minLat) / (maxLat - minLat)) * 100));
    return { x, y };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900">จัดสรรรถ วางแผนเส้นทาง & แผนที่ติดตามรถ (Live Map)</h2>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                sseConnected ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
              }`}
            >
              <Radio className={`h-3 w-3 ${sseConnected ? 'animate-pulse text-emerald-600' : ''}`} />
              {sseConnected ? 'LIVE SSE' : 'กำลังเชื่อมต่อ...'}
            </span>
          </div>
          <p className="text-sm text-slate-600">รับพิกัด GPS สดแบบเรียลไทม์จากแอปคนขับทันที • อัปเดตล่าสุด {lastSync}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSimulating((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold shadow-sm ${
              simulating
                ? 'bg-rose-600 text-white hover:bg-rose-700'
                : 'bg-teal-700 text-white hover:bg-teal-800'
            }`}
          >
            {simulating ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {simulating ? 'หยุดจำลองรถวิ่ง' : 'จำลองรถวิ่งเรียลไทม์'}
          </button>
          <button
            onClick={() => void loadAll()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" /> รีเฟรชแผนที่
          </button>
        </div>
      </div>

      {message && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm font-medium text-teal-900">
          {message}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-bold text-slate-900">
              <MapPin className="h-4 w-4 text-teal-700" /> แผนที่ติดตามรถขนส่งแบบเรียลไทม์ (Google Maps / Radar)
            </h3>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
<<<<<<< Updated upstream
                onClick={() => setMapView('radar')}
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  mapView === 'radar' ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Radar Map
              </button>
              <button
                type="button"
=======
>>>>>>> Stashed changes
                onClick={() => setMapView('gmaps')}
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  mapView === 'gmaps' ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Google Maps
              </button>
<<<<<<< Updated upstream
=======
              <button
                type="button"
                onClick={() => setMapView('radar')}
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  mapView === 'radar' ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Radar Map
              </button>
>>>>>>> Stashed changes
            </div>
          </div>

          {mapView === 'gmaps' ? (
<<<<<<< Updated upstream
            <GoogleMapView
              vehicles={vehicles}
              stops={activeStops}
              selectedVehicleId={selectedVehicleId}
              overviewPolyline={optResult?.overview_polyline || null}
              heightClass="h-80"
=======
            <GoogleLiveMap
              apiKey={mapsConfig.api_key}
              vehicles={vehicles}
              activeStops={activeStops}
              selectedVehicleId={selectedVehicleId}
>>>>>>> Stashed changes
            />
          ) : (
            <div className="relative h-80 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full opacity-25">
              {[20, 40, 60, 80].map((v) => (
                <React.Fragment key={v}>
                  <line x1={v} y1={0} x2={v} y2={100} stroke="#94a3b8" strokeWidth="0.3" />
                  <line x1={0} y1={v} x2={100} y2={v} stroke="#94a3b8" strokeWidth="0.3" />
                </React.Fragment>
              ))}
              <path d="M 18 0 Q 22 45 28 100" fill="none" stroke="#38bdf8" strokeWidth="1.2" />
            </svg>

            {activeStops.map((s) => {
              const pos = project(s.receiver_lat, s.receiver_lng);
              return (
                <div
                  key={`stop-${s.id}`}
                  style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                  title={`${s.tracking_number} - ${s.receiver_name}`}
                  className="group absolute -translate-x-1/2 -translate-y-1/2"
                >
                  <div className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-amber-500 text-[10px] font-bold text-slate-950 shadow">
                    {s.route_sequence ?? '•'}
                  </div>
                </div>
              );
            })}

            {vehicles.map((v) => {
              const pos = project(v.current_lat, v.current_lng);
              return (
                <div
                  key={`veh-${v.id}`}
                  style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                >
                  <div className="flex items-center gap-1 rounded-full border-2 border-white bg-teal-600 px-2 py-0.5 text-[11px] font-bold text-white shadow-lg">
                    <Truck className="h-3 w-3" />
                    <span>{v.plate_number.split(' ')[0]}</span>
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>

        <div className="space-y-3 lg:col-span-2">
          <h3 className="font-bold text-slate-900">ทะเบียนยานพาหนะและการแจ้งเตือน (FR-2.3)</h3>
          {vehicles.map((v) => {
            const pct = Math.min(100, Math.round(((v.current_load_kg ?? 0) / v.max_weight_kg) * 100));
            return (
              <div key={v.id} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900">{v.plate_number}</div>
                    <div className="text-xs text-slate-500">
                      {v.vehicle_type} • คนขับ: {v.driver_name || 'ยังไม่ระบุ'}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      v.status === 'on_route' ? 'bg-teal-100 text-teal-800' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {v.status === 'on_route' ? 'กำลังวิ่งงาน' : 'พร้อมใช้งาน'}
                  </span>
                </div>

                <div className="mt-2.5">
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>น้ำหนักบรรทุก ({v.active_orders_count ?? 0} งาน)</span>
                    <span>
                      {v.current_load_kg ?? 0} / {v.max_weight_kg} กก. ({pct}%)
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-teal-600" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                {(v.tax_alert || v.maintenance_alert) && (
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold text-amber-800">
                    {v.maintenance_alert && (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5">
                        <AlertTriangle className="h-3 w-3" /> ครบซ่อมบำรุงใน {v.maintenance_days_remaining} วัน
                      </span>
                    )}
                    {v.tax_alert && (
                      <span className="inline-flex items-center gap-1 rounded bg-rose-100 px-2 py-0.5 text-rose-800">
                        <AlertTriangle className="h-3 w-3" /> ต่อภาษีใน {v.tax_days_remaining} วัน
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="font-bold text-slate-900">1. เลือกพัสดุเพื่อมอบหมายรถ (รอจัดส่ง {pendingOrders.length} ชิ้น)</h3>
          <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
            {pendingOrders.length === 0 ? (
              <p className="text-sm text-slate-500">ไม่มีพัสดุค้างรอจัดสรร</p>
            ) : (
              pendingOrders.map((o) => (
                <label
                  key={o.id}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 p-3 hover:bg-slate-50"
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={selectedOrderIds.includes(o.id)}
                      onChange={() => toggleOrder(o.id)}
                      className="h-4 w-4 rounded text-teal-700"
                    />
                    <div>
                      <div className="font-mono text-sm font-semibold text-slate-900">{o.tracking_number}</div>
                      <div className="text-xs text-slate-600">
                        {o.receiver_name} • {o.zone_code} • {o.weight_kg} กก.
                      </div>
                    </div>
                  </div>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{o.status}</span>
                </label>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <h3 className="font-bold text-slate-900">2. มอบหมายงานและจัดเรียงจุดแวะส่ง</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-600">เลือกรถขนส่ง</label>
              <select
                value={selectedVehicleId}
                onChange={(e) => setSelectedVehicleId(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.plate_number} ({v.zone_code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">เลือกพนักงานขับรถ</label>
              <select
                value={selectedDriverId}
                onChange={(e) => setSelectedDriverId(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.full_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleAssign}
              disabled={selectedOrderIds.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              <CheckSquare className="h-4 w-4" /> มอบหมายงาน ({selectedOrderIds.length})
            </button>
            <button
              onClick={handleOptimize}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400"
            >
              <Route className="h-4 w-4" /> จัดเรียงลำดับจุดส่งอัตโนมัติ
            </button>
          </div>

          {optResult && (
<<<<<<< Updated upstream
            <div className="rounded-xl bg-slate-50 p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-slate-900">
                  ลำดับจุดส่งที่แนะนำ (รวม {optResult.total_distance_km} กม.
                  {optResult.total_duration_min ? ` • ~${optResult.total_duration_min} นาที` : ''})
                </div>
                <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-semibold text-teal-800">
                  {optResult.provider === 'google_maps' ? 'Google Directions API' : 'Built-in Haversine'}
                </span>
              </div>
              <ol className="mt-2 space-y-1">
=======
            <div className="rounded-xl bg-slate-50 p-3 text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-slate-900">
                  ลำดับจุดส่งที่แนะนำ (รวม {optResult.total_distance_km} กม. • {optResult.duration_text || '-'})
                </div>
                {optResult.google_maps_nav_url && (
                  <a
                    href={optResult.google_maps_nav_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 font-semibold text-white hover:bg-sky-700"
                  >
                    <ExternalLink className="h-3 w-3" /> เปิดนำทางใน Google Maps
                  </a>
                )}
              </div>
              <ol className="space-y-1">
>>>>>>> Stashed changes
                {optResult.ordered_stops.map((s) => (
                  <li key={s.tracking_number} className="flex items-center gap-2 text-slate-700">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-700 text-[10px] font-bold text-white">
                      {s.route_sequence}
                    </span>
                    <span className="font-mono font-semibold">{s.tracking_number}</span>
                    <span>— {s.receiver_name}</span>
                  </li>
                ))}
              </ol>
              {optResult.ordered_stops.length > 0 && (() => {
                const selV = vehicles.find((v) => v.id === selectedVehicleId);
                const originParam = selV ? `&origin=${selV.current_lat},${selV.current_lng}` : '';
                const last = optResult.ordered_stops[optResult.ordered_stops.length - 1];
                const waypoints = optResult.ordered_stops
                  .slice(0, -1)
                  .map((s) => `${s.lat},${s.lng}`)
                  .join('|');
                const wpParam = waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : '';
                const gmapsUrl = `https://www.google.com/maps/dir/?api=1${originParam}&destination=${last.lat},${last.lng}${wpParam}&travelmode=driving`;
                return (
                  <a
                    href={gmapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
                  >
                    <Navigation className="h-3.5 w-3.5" /> เปิดเส้นทางทั้งหมดใน Google Maps
                  </a>
                );
              })()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
