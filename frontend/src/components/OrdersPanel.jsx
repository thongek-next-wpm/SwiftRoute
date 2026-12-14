import React, { useEffect, useState } from 'react';
<<<<<<< Updated upstream
import { Plus, Upload, QrCode, Calculator, Search, MapPin, Loader2 } from 'lucide-react';
=======
import { Plus, Upload, QrCode, Calculator, Search, MapPin } from 'lucide-react';
>>>>>>> Stashed changes
import { apiFetch } from '../api';
import { STATUS_LABELS } from '../constants';
import { ShippingLabelModal } from './ShippingLabelModal';
import { GoogleMapView } from './GoogleMapView';

export function OrdersPanel() {
  const [orders, setOrders] = useState([]);
  const [zones, setZones] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedLabel, setSelectedLabel] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showImport, setShowImport] = useState(false);

  const [form, setForm] = useState({
    sender_name: 'บริษัท สยามอีคอมเมิร์ซ จำกัด',
    sender_phone: '081-444-0001',
    sender_address: '99 ถ.สีลม เขตบางรัก กทม.',
    receiver_name: '',
    receiver_phone: '',
    receiver_address: '',
<<<<<<< Updated upstream
    receiver_lat: null,
    receiver_lng: null,
    distance_km: null,
=======
    receiver_lat: '',
    receiver_lng: '',
>>>>>>> Stashed changes
    zone_code: 'BKK-C',
    weight_kg: 2,
    volume_cm3: 6000,
    cod_amount: 0,
  });

  const [geoLoading, setGeoLoading] = useState(false);
  const [geoInfo, setGeoInfo] = useState(null);
  const [feeEstimate, setFeeEstimate] = useState(null);
  const [csvText, setCsvText] = useState(
    'receiver_name,receiver_phone,receiver_address,zone_code,weight_kg,cod_amount\nคุณสมชาย ทดสอบ,081-999-0001,123 ถ.ลาดพร้าว กทม.,BKK-N,3.5,1200\nคุณวิภา รักดี,089-888-0002,88 ถ.บางนา-ตราด กทม.,BKK-E,1.5,0'
  );
  const [message, setMessage] = useState('');

  const loadData = async () => {
    const [oRes, zRes] = await Promise.all([
      apiFetch(`/orders?status=${statusFilter}&search=${encodeURIComponent(search)}`),
      apiFetch('/orders/zones'),
    ]);
    setOrders(oRes.orders);
    setZones(zRes.zones);
  };

  useEffect(() => {
    void loadData();
  }, [statusFilter]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch('/orders/calculate-fee', {
          method: 'POST',
          body: JSON.stringify({
            weight_kg: form.weight_kg,
            volume_cm3: form.volume_cm3,
            zone_code: form.zone_code,
            cod_amount: form.cod_amount,
            distance_km: form.distance_km || undefined,
          }),
        });
        setFeeEstimate(res);
      } catch {
        // ignore transient errors
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [form.weight_kg, form.volume_cm3, form.zone_code, form.cod_amount, form.distance_km]);

  const handleGeocodeAddress = async () => {
    if (!form.receiver_address.trim()) return;
    setGeoLoading(true);
    try {
      const geo = await apiFetch('/maps/geocode', {
        method: 'POST',
        body: JSON.stringify({ address: form.receiver_address, zone_code: form.zone_code }),
      });
      const dist = await apiFetch('/maps/distance', {
        method: 'POST',
        body: JSON.stringify({
          origin: { lat: 13.7563, lng: 100.5018 },
          destination: { lat: geo.lat, lng: geo.lng },
        }),
      });
      setForm((prev) => ({
        ...prev,
        receiver_lat: geo.lat,
        receiver_lng: geo.lng,
        distance_km: dist.distance_km || null,
        zone_code: geo.zone_code || prev.zone_code,
      }));
      setGeoInfo({
        formatted_address: geo.formatted_address,
        provider: geo.provider,
        distance_text: dist.distance_text,
        duration_text: dist.duration_text,
      });
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'ค้นหาพิกัดไม่สำเร็จ');
    } finally {
      setGeoLoading(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setMessage('');
    try {
      const res = await apiFetch('/orders', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setMessage(`สร้างออเดอร์ ${res.order.tracking_number} เรียบร้อยแล้ว`);
      setShowCreate(false);
      setForm((prev) => ({
        ...prev,
        receiver_name: '',
        receiver_phone: '',
        receiver_address: '',
        receiver_lat: null,
        receiver_lng: null,
        distance_km: null,
      }));
      setGeoInfo(null);
      await loadData();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    }
  };

  const handleBulkImport = async () => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) return;
    const headers = lines[0].split(',').map((h) => h.trim());
    const items = lines.slice(1).map((line) => {
      const cols = line.split(',').map((c) => c.trim());
      const obj = {};
      headers.forEach((h, i) => {
        obj[h] = cols[i] ?? '';
      });
      return obj;
    });

    try {
      const res = await apiFetch('/orders/import', {
        method: 'POST',
        body: JSON.stringify({ items }),
      });
      setMessage(`นำเข้าออเดอร์สำเร็จ ${res.imported_count} รายการ`);
      setShowImport(false);
      await loadData();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'นำเข้าข้อมูลไม่สำเร็จ');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">จัดการคำสั่งซื้อและพัสดุ (Order & Shipment)</h2>
          <p className="text-sm text-slate-600">สร้างออเดอร์ นำเข้า CSV คำนวณค่าขนส่งอัตโนมัติ และพิมพ์ใบปะหน้า QR/Barcode</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              setShowImport((v) => !v);
              setShowCreate(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-4 w-4" /> นำเข้า CSV
          </button>
          <button
            onClick={() => {
              setShowCreate((v) => !v);
              setShowImport(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" /> สร้างออเดอร์ใหม่
          </button>
        </div>
      </div>

      {message && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm font-medium text-teal-900">
          {message}
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreate} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 font-bold text-slate-900">สร้างรายการส่งพัสดุใหม่</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="text-xs font-semibold text-slate-600">ชื่อผู้ส่ง</label>
              <input
                value={form.sender_name}
                onChange={(e) => setForm({ ...form, sender_name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">เบอร์ผู้ส่ง</label>
              <input
                value={form.sender_phone}
                onChange={(e) => setForm({ ...form, sender_phone: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">ที่อยู่ผู้ส่ง</label>
              <input
                value={form.sender_address}
                onChange={(e) => setForm({ ...form, sender_address: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">ชื่อผู้รับ *</label>
              <input
                value={form.receiver_name}
                onChange={(e) => setForm({ ...form, receiver_name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">เบอร์ผู้รับ</label>
              <input
                value={form.receiver_phone}
                onChange={(e) => setForm({ ...form, receiver_phone: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">โซนปลายทาง</label>
              <select
                value={form.zone_code}
                onChange={(e) => setForm({ ...form, zone_code: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {zones.map((z) => (
                  <option key={z.code} value={z.code}>
                    {z.code} — {z.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
<<<<<<< Updated upstream
              <label className="text-xs font-semibold text-slate-600">ที่อยู่ปลายทาง *</label>
              <div className="mt-1 flex flex-col gap-2 sm:flex-row">
                <input
                  value={form.receiver_address}
                  onChange={(e) => setForm({ ...form, receiver_address: e.target.value })}
                  placeholder="เช่น 999 ถ.พระราม 1 แขวงปทุมวัน เขตปทุมวัน กทม."
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  required
                />
                <button
                  type="button"
                  onClick={handleGeocodeAddress}
                  disabled={geoLoading || !form.receiver_address.trim()}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50"
                >
                  {geoLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MapPin className="h-3.5 w-3.5" />}
                  ค้นหาพิกัด Google Maps
                </button>
              </div>
              {form.receiver_lat != null && form.receiver_lng != null && (
                <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-teal-800">
                      พิกัด: {form.receiver_lat.toFixed(5)}, {form.receiver_lng.toFixed(5)}
                      {geoInfo?.distance_text ? ` • ระยะทางจากคลัง ${geoInfo.distance_text} (${geoInfo.duration_text})` : ''}
                    </span>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 border border-slate-200">
                      {geoInfo?.provider === 'google_maps' ? 'Google Geocoding API' : 'Zone Fallback'}
                    </span>
                  </div>
                  <GoogleMapView
                    pickable
                    pickedLocation={{ lat: form.receiver_lat, lng: form.receiver_lng }}
                    onPickLocation={({ lat, lng }) =>
                      setForm((prev) => ({ ...prev, receiver_lat: lat, receiver_lng: lng }))
                    }
                    heightClass="h-48"
                    showFallbackNotice={false}
                  />
=======
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-600">ที่อยู่ปลายทาง *</label>
                <button
                  type="button"
                  onClick={async () => {
                    if (!form.receiver_address.trim()) return;
                    try {
                      const geo = await apiFetch('/dispatch/geocode', {
                        method: 'POST',
                        body: JSON.stringify({ address: form.receiver_address, zone_code: form.zone_code }),
                      });
                      setForm((prev) => ({
                        ...prev,
                        receiver_lat: geo.lat,
                        receiver_lng: geo.lng,
                      }));
                      setMessage(`ดึงพิกัดสำเร็จ (${geo.lat.toFixed(4)}, ${geo.lng.toFixed(4)}) via ${geo.provider}`);
                    } catch (err) {
                      setMessage(err instanceof Error ? err.message : 'ดึงพิกัดไม่สำเร็จ');
                    }
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
                >
                  <MapPin className="h-3.5 w-3.5" /> ดึงพิกัดจาก Google Maps
                </button>
              </div>
              <input
                value={form.receiver_address}
                onChange={(e) => setForm({ ...form, receiver_address: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
              {form.receiver_lat && form.receiver_lng && (
                <div className="mt-1 text-[11px] text-teal-700">
                  พิกัด GPS: {Number(form.receiver_lat).toFixed(5)}, {Number(form.receiver_lng).toFixed(5)}
>>>>>>> Stashed changes
                </div>
              )}
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">น้ำหนัก (กก.)</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={form.weight_kg}
                onChange={(e) => setForm({ ...form, weight_kg: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">ปริมาตร (ลบ.ซม.)</label>
              <input
                type="number"
                step="500"
                value={form.volume_cm3}
                onChange={(e) => setForm({ ...form, volume_cm3: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">ยอดเก็บเงินปลายทาง COD (บาท)</label>
              <input
                type="number"
                min="0"
                value={form.cod_amount}
                onChange={(e) => setForm({ ...form, cod_amount: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
            <div className="flex items-center gap-2 text-sm text-slate-700">
              <Calculator className="h-4 w-4 text-teal-700" />
              <span>
                ค่าขนส่งประเมิน: <strong className="text-lg text-teal-800">฿{feeEstimate?.totalFee ?? 0}</strong>{' '}
                <span className="text-xs text-slate-500">
                  (น้ำหนักคิดค่าบริการ {feeEstimate?.chargeableWeightKg ?? form.weight_kg} กก., ค่าธรรมเนียม COD ฿
                  {feeEstimate?.codFee ?? 0})
                </span>
              </span>
            </div>
            <button
              type="submit"
              className="rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              บันทึกและออกเลข Tracking
            </button>
          </div>
        </form>
      )}

      {showImport && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="font-bold text-slate-900">นำเข้าออเดอร์จำนวนมาก (CSV Bulk Import)</h3>
          <p className="mt-1 text-xs text-slate-500">
            วางข้อมูล CSV ที่มีคอลัมน์ receiver_name, receiver_phone, receiver_address, zone_code, weight_kg, cod_amount
          </p>
          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="mt-3 w-full rounded-xl border border-slate-300 p-3 font-mono text-xs"
          />
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={handleBulkImport}
              className="rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              นำเข้าข้อมูลทันที
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void loadData()}
            placeholder="ค้นหาเลข Tracking / ชื่อผู้รับ..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="all">ทุกสถานะ</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
        <button
          onClick={() => void loadData()}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          ค้นหา
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Tracking No.</th>
              <th className="px-4 py-3">ผู้รับ / ปลายทาง</th>
              <th className="px-4 py-3">โซน</th>
              <th className="px-4 py-3">น้ำหนัก</th>
              <th className="px-4 py-3">COD / ค่าส่ง</th>
              <th className="px-4 py-3">สถานะ</th>
              <th className="px-4 py-3 text-right">ฉลาก</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-mono font-semibold text-teal-800">{o.tracking_number}</td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-900">{o.receiver_name}</div>
                  <div className="max-w-xs truncate text-xs text-slate-500">{o.receiver_address}</div>
                </td>
                <td className="px-4 py-3">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800">
                    {o.zone_code}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-700">{o.weight_kg} กก.</td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-900">฿{o.shipping_fee}</div>
                  {o.cod_amount > 0 && (
                    <div className="text-xs font-medium text-amber-700">COD ฿{o.cod_amount.toLocaleString()}</div>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_LABELS[o.status]?.color}`}>
                    {STATUS_LABELS[o.status]?.label}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => setSelectedLabel(o)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <QrCode className="h-3.5 w-3.5" /> ใบปะหน้า
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedLabel && <ShippingLabelModal order={selectedLabel} onClose={() => setSelectedLabel(null)} />}
    </div>
  );
}
