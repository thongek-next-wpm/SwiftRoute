import React, { useState } from 'react';
import { Search, PackageCheck, MapPin, Truck, CheckCircle2, AlertCircle, Clock } from 'lucide-react';
import { apiFetch } from '../api';
import { STATUS_LABELS } from '../constants';
import { GoogleMapView } from './GoogleMapView';

const SAMPLE_TRACKINGS = ['SR-20261211-1001', 'SR-20261211-1003', 'SR-20261210-0998'];

export function PublicTracking() {
  const [query, setQuery] = useState('SR-20261211-1001');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleTrack = async (trackingNo) => {
    const code = trackingNo.trim().toUpperCase();
    if (!code) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch(`/orders/track/${encodeURIComponent(code)}`);
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : 'ไม่พบข้อมูลพัสดุ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-2xl bg-gradient-to-br from-teal-900 via-teal-800 to-slate-900 p-6 text-white shadow-lg sm:p-8">
        <div className="flex items-center gap-2 text-teal-200 text-sm font-medium">
          <PackageCheck className="h-4 w-4" />
          <span>Public Parcel Tracking (ไม่ต้องเข้าสู่ระบบ)</span>
        </div>
        <h2 className="mt-1 text-2xl font-bold sm:text-3xl">ตรวจสอบสถานะพัสดุแบบเรียลไทม์</h2>
        <p className="mt-1 text-sm text-teal-100">กรอกหมายเลข Tracking ของคุณเพื่อดูไทม์ไลน์การจัดส่งและหลักฐาน e-POD</p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleTrack(query);
          }}
          className="mt-5 flex flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="เช่น SR-20261211-1001"
              className="w-full rounded-xl bg-white py-3 pl-11 pr-4 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-400"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-amber-500 px-6 py-3 font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
          >
            {loading ? 'กำลังค้นหา...' : 'ติดตามพัสดุ'}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-teal-100">
          <span>ตัวอย่างเลขพัสดุ:</span>
          {SAMPLE_TRACKINGS.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setQuery(code);
                void handleTrack(code);
              }}
              className="rounded-lg bg-white/15 px-2.5 py-1 font-mono hover:bg-white/25"
            >
              {code}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-800">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="grid gap-6 md:grid-cols-3">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:col-span-1">
            <div className="flex items-center justify-between">
              <span className="font-mono text-sm font-bold text-teal-700">{result.order.tracking_number}</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  STATUS_LABELS[result.order.status]?.color ?? 'bg-slate-100 text-slate-700'
                }`}
              >
                {STATUS_LABELS[result.order.status]?.label ?? result.order.status}
              </span>
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-3 text-sm">
              <div>
                <div className="text-xs text-slate-500">ผู้รับปลายทาง</div>
                <div className="font-semibold text-slate-900">{result.order.receiver_name}</div>
                <div className="text-xs text-slate-600">{result.order.receiver_address}</div>
              </div>
              <div className="flex justify-between pt-2 text-xs text-slate-600">
                <span>โซนจัดส่ง:</span>
                <span className="font-semibold text-slate-900">{result.order.zone_code}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-600">
                <span>น้ำหนัก:</span>
                <span className="font-semibold text-slate-900">{result.order.weight_kg} กก.</span>
              </div>
              <div className="flex justify-between text-xs text-slate-600">
                <span>เก็บเงินปลายทาง (COD):</span>
                <span className="font-semibold text-amber-700">
                  {result.order.cod_amount > 0 ? `฿${result.order.cod_amount.toLocaleString()}` : 'ไม่มี'}
                </span>
              </div>
              {result.order.driver_name && (
                <div className="mt-2 flex items-center gap-2 rounded-lg bg-slate-50 p-2.5 text-xs">
                  <Truck className="h-4 w-4 text-teal-700" />
                  <div>
                    <div className="font-semibold text-slate-900">{result.order.driver_name}</div>
                    <div className="text-slate-500">ทะเบียน {result.order.vehicle_plate || '-'}</div>
                  </div>
                </div>
              )}
            </div>

            {result.epod && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <div className="flex items-center gap-1.5 font-bold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  หลักฐานการส่งมอบ (e-POD)
                </div>
                <div className="mt-1 text-emerald-800">
                  บันทึกเมื่อ: {new Date(result.epod.captured_at).toLocaleString('th-TH')}
                </div>
                {result.epod.gps_lat && (
                  <div className="mt-0.5 flex items-center gap-1 text-emerald-700">
                    <MapPin className="h-3.5 w-3.5" />
                    GPS: {result.epod.gps_lat.toFixed(4)}, {result.epod.gps_lng?.toFixed(4)}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="space-y-6 md:col-span-2">
            {(result.order.receiver_lat != null || result.order.vehicle_lat != null) && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="mb-3 flex items-center gap-2 font-bold text-slate-900">
                  <MapPin className="h-5 w-5 text-teal-700" />
                  แผนที่ตำแหน่งพัสดุและจุดจัดส่ง (Google Maps)
                </h3>
                <GoogleMapView
                  vehicles={
                    result.order.vehicle_lat != null && ['assigned', 'out_for_delivery'].includes(result.order.status)
                      ? [
                          {
                            id: 1,
                            plate_number: result.order.vehicle_plate || 'รถจัดส่ง',
                            driver_name: result.order.driver_name || '',
                            status: 'on_route',
                            current_lat: result.order.vehicle_lat,
                            current_lng: result.order.vehicle_lng,
                          },
                        ]
                      : []
                  }
                  stops={
                    result.order.receiver_lat != null
                      ? [
                          {
                            id: result.order.id,
                            tracking_number: result.order.tracking_number,
                            receiver_name: result.order.receiver_name,
                            receiver_address: result.order.receiver_address,
                            receiver_lat: result.order.receiver_lat,
                            receiver_lng: result.order.receiver_lng,
                            route_sequence: 1,
                          },
                        ]
                      : []
                  }
                  heightClass="h-64"
                />
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="mb-4 flex items-center gap-2 font-bold text-slate-900">
                <Clock className="h-5 w-5 text-teal-700" />
                ไทม์ไลน์สถานะพัสดุ
              </h3>
              <div className="space-y-4">
                {result.timeline.map((ev, idx) => (
                  <div key={ev.id} className="relative flex gap-3 pb-4 last:pb-0">
                    {idx !== result.timeline.length - 1 && (
                      <div className="absolute left-[9px] top-6 h-full w-0.5 bg-slate-200" />
                    )}
                    <div
                      className={`mt-1 h-5 w-5 shrink-0 rounded-full border-2 ${
                        idx === 0 ? 'border-teal-600 bg-teal-600' : 'border-slate-300 bg-white'
                      }`}
                    />
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{ev.description}</span>
                        <span className="text-xs text-slate-500">
                          {new Date(ev.created_at).toLocaleString('th-TH')}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-600">
                        สถานที่: {ev.location} • ผู้ดำเนินการ: {ev.actor_name}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
