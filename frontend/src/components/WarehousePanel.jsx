import React, { useEffect, useState } from 'react';
import { ScanBarcode, AlertOctagon, CheckCircle2, Package } from 'lucide-react';
import { apiFetch } from '../api';

export function WarehousePanel() {
  const [trackingInput, setTrackingInput] = useState('SR-20261211-1004');
  const [action, setAction] = useState('check_in');
  const [expectedZone, setExpectedZone] = useState('all');
  const [zones, setZones] = useState([]);
  const [lastResult, setLastResult] = useState(null);
  const [summary, setSummary] = useState(null);

  const loadSummary = async () => {
    const [sumRes, zRes] = await Promise.all([apiFetch('/warehouse/summary'), apiFetch('/orders/zones')]);
    setSummary(sumRes);
    setZones(zRes.zones);
  };

  useEffect(() => {
    void loadSummary();
  }, []);

  const handleScan = async (e) => {
    e.preventDefault();
    if (!trackingInput.trim()) return;
    try {
      const res = await apiFetch('/warehouse/scan', {
        method: 'POST',
        body: JSON.stringify({
          tracking_number: trackingInput.trim(),
          action,
          expected_zone: expectedZone,
        }),
      });
      setLastResult(res);
      await loadSummary();
    } catch (err) {
      setLastResult({
        success: false,
        error: err instanceof Error ? err.message : 'สแกนไม่สำเร็จ',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">จัดการคลังสินค้าและคัดแยกโซน (Warehouse & Hub)</h2>
        <p className="text-sm text-slate-600">สแกนบาร์โค้ดรับเข้าคลัง คัดแยกตามสายรถ และตรวจสอบป้องกันการขึ้นรถผิดสาย</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={handleScan} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { id: 'check_in', label: '1. สแกนรับเข้าคลัง' },
              { id: 'sort', label: '2. คัดแยกโซนสายรถ' },
              { id: 'load', label: '3. ปล่อยพัสดุขึ้นรถ' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setAction(m.id)}
                className={`rounded-xl border px-3 py-3 text-sm font-bold transition ${
                  action === m.id
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-600">รหัสพัสดุ / บาร์โค้ด (Tracking Number)</label>
              <div className="relative mt-1">
                <ScanBarcode className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                <input
                  type="text"
                  value={trackingInput}
                  onChange={(e) => setTrackingInput(e.target.value)}
                  placeholder="สแกนหรือพิมพ์เลข Tracking..."
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 font-mono text-sm uppercase focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">ช่องคัดแยก / สายรถที่กำลังเปิดรับ (ป้องกันผิดสาย)</label>
              <select
                value={expectedZone}
                onChange={(e) => setExpectedZone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              >
                <option value="all">ทุกโซน (ตรวจสอบอัตโนมัติ)</option>
                {zones.map((z) => (
                  <option key={z.code} value={z.code}>
                    สายรถ {z.code} ({z.name})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5 text-xs">
              {['SR-20261211-1003', 'SR-20261211-1004'].map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setTrackingInput(code)}
                  className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-slate-700 hover:bg-slate-200"
                >
                  {code}
                </button>
              ))}
            </div>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-6 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
            >
              ยืนยันการสแกน
            </button>
          </div>

          {lastResult && (
            <div
              className={`rounded-xl border p-4 ${
                lastResult.error || lastResult.warning
                  ? 'border-rose-300 bg-rose-50 text-rose-900'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-900'
              }`}
            >
              {lastResult.error || lastResult.warning ? (
                <div className="flex items-start gap-2.5">
                  <AlertOctagon className="h-6 w-6 shrink-0 text-rose-600" />
                  <div>
                    <div className="font-bold">แจ้งเตือนความผิดพลาดในการคัดแยก!</div>
                    <div className="text-sm">{lastResult.error || lastResult.warning}</div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                    <div>
                      <div className="font-bold">
                        สแกนสำเร็จ: <span className="font-mono">{lastResult.tracking_number}</span>
                      </div>
                      <div className="text-xs">สถานะใหม่: {lastResult.new_status}</div>
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-900 px-4 py-2 text-center text-white">
                    <div className="text-[10px] uppercase text-slate-300">สายรถ / โซน</div>
                    <div className="text-lg font-extrabold">{lastResult.zone_code}</div>
                  </div>
                </div>
              )}
            </div>
          )}
        </form>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="flex items-center gap-2 font-bold text-slate-900">
            <Package className="h-4 w-4 text-teal-700" /> พัสดุรอปล่อยขึ้นรถแยกตามโซน
          </h3>
          <div className="mt-3 space-y-2">
            {summary?.by_zone.map((z) => (
              <div key={z.zone_code} className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm">
                <span className="font-bold text-slate-800">{z.zone_code}</span>
                <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-bold text-teal-800">
                  {z.count} ชิ้น
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
