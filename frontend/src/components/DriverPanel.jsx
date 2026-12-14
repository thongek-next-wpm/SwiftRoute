import React, { useEffect, useRef, useState } from 'react';
import { Navigation, Camera, CheckCircle2, XCircle, Wifi, WifiOff, RefreshCw, MapPin, Phone, Radio } from 'lucide-react';
import { apiFetch } from '../api';
import { STATUS_LABELS } from '../constants';

const OFFLINE_KEY = 'swiftroute_offline_epods';

export function DriverPanel() {
  const [jobs, setJobs] = useState([]);
  const [activeOrder, setActiveOrder] = useState(null);
  const [mode, setMode] = useState('delivered');
  const [failureReason, setFailureReason] = useState('ติดต่อผู้รับไม่ได้');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [photoData, setPhotoData] = useState('');
  const [offlineMode, setOfflineMode] = useState(!navigator.onLine);
  const [offlineQueue, setOfflineQueue] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(OFFLINE_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [message, setMessage] = useState('');
  const [gpsTracking, setGpsTracking] = useState(false);
  const [lastGps, setLastGps] = useState(null);

  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const watchIdRef = useRef(null);

  const sendDriverLocation = async (lat, lng, speedKmh = 0) => {
    if (offlineMode) return;
    try {
      const res = await apiFetch('/driver/location', {
        method: 'POST',
        body: JSON.stringify({ lat, lng, speed_kmh: speedKmh }),
      });
      setLastGps({ lat: res.lat, lng: res.lng, speed_kmh: res.speed_kmh, time: new Date().toLocaleTimeString('th-TH') });
    } catch {
      // ignore transient network errors
    }
  };

  const stopGpsWatch = () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setGpsTracking(false);
  };

  const toggleGpsWatch = () => {
    if (gpsTracking) {
      stopGpsWatch();
      setMessage('หยุดส่งพิกัด GPS เรียลไทม์แล้ว');
      return;
    }
    if (!navigator.geolocation) {
      setMessage('อุปกรณ์นี้ไม่รองรับ Geolocation GPS');
      return;
    }
    setGpsTracking(true);
    setMessage('กำลังเริ่มส่งพิกัด GPS จริงแบบเรียลไทม์ไปยังศูนย์ควบคุม...');
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const speedKmh = pos.coords.speed ? Math.round(pos.coords.speed * 3.6) : 0;
        void sendDriverLocation(pos.coords.latitude, pos.coords.longitude, speedKmh);
      },
      (err) => {
        setMessage(`ไม่สามารถอ่านพิกัด GPS ได้: ${err.message}`);
        stopGpsWatch();
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
  };

  useEffect(() => {
    return () => stopGpsWatch();
  }, []);

  const loadJobs = async () => {
    if (offlineMode) return;
    try {
      const res = await apiFetch('/driver/jobs');
      setJobs(res.jobs);
    } catch {
      // keep cached jobs
    }
  };

  useEffect(() => {
    void loadJobs();
  }, [offlineMode]);

  const syncQueue = async () => {
    if (offlineMode || offlineQueue.length === 0) return;
    const remaining = [];
    let syncedCount = 0;
    for (const item of offlineQueue) {
      try {
        await apiFetch('/driver/epod', {
          method: 'POST',
          body: JSON.stringify(item),
        });
        syncedCount++;
      } catch {
        remaining.push(item);
      }
    }
    setOfflineQueue(remaining);
    localStorage.setItem(OFFLINE_KEY, JSON.stringify(remaining));
    if (syncedCount > 0) {
      setMessage(`ซิงค์ข้อมูลออฟไลน์ขึ้นเซิร์ฟเวอร์สำเร็จ ${syncedCount} รายการ`);
      await loadJobs();
    }
  };

  useEffect(() => {
    if (!offlineMode && offlineQueue.length > 0) {
      void syncQueue();
    }
  }, [offlineMode]);

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPhotoData(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const getPoint = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const startDraw = (e) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    const pt = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f172a';
  };

  const moveDraw = (e) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const endDraw = () => {
    drawingRef.current = false;
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleSubmitEpod = async () => {
    if (!activeOrder) return;
    const signatureData = mode === 'delivered' && canvasRef.current ? canvasRef.current.toDataURL('image/png') : '';
    const payload = {
      order_id: activeOrder.id,
      tracking_number: activeOrder.tracking_number,
      type: mode,
      photo_data: photoData,
      signature_data: signatureData,
      failure_reason: mode === 'failed' ? failureReason : '',
      gps_lat: activeOrder.receiver_lat,
      gps_lng: activeOrder.receiver_lng,
      payment_method: paymentMethod,
      captured_at: new Date().toISOString(),
    };

    if (offlineMode) {
      const updated = [...offlineQueue, payload];
      setOfflineQueue(updated);
      localStorage.setItem(OFFLINE_KEY, JSON.stringify(updated));
      setJobs((prev) => prev.map((j) => (j.id === activeOrder.id ? { ...j, status: mode } : j)));
      setMessage(`บันทึก e-POD (${activeOrder.tracking_number}) ลงเครื่องแบบออฟไลน์แล้ว รอซิงค์เมื่อมีสัญญาณ`);
      setActiveOrder(null);
      setPhotoData('');
      return;
    }

    try {
      await apiFetch('/driver/epod', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setMessage(`บันทึกสถานะ ${activeOrder.tracking_number} เรียบร้อยแล้ว`);
      setActiveOrder(null);
      setPhotoData('');
      await loadJobs();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ');
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 p-4 text-white shadow">
        <div>
          <h2 className="text-lg font-bold">แอปพนักงานขับรถ (Driver & e-POD)</h2>
          <p className="text-xs text-slate-300">ออกแบบปุ่มใหญ่ ใช้งานมือเดียวกลางแจ้งได้สะดวก พร้อมโหมดออฟไลน์</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleGpsWatch}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ${
              gpsTracking ? 'bg-rose-600 text-white animate-pulse' : 'bg-teal-600 text-white hover:bg-teal-500'
            }`}
          >
            <Radio className="h-4 w-4" />
            {gpsTracking ? 'กำลังส่ง GPS จริง (กดหยุด)' : 'ส่งพิกัด GPS เรียลไทม์'}
          </button>
          <button
            type="button"
            onClick={() => setOfflineMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ${
              offlineMode ? 'bg-amber-500 text-slate-950' : 'bg-emerald-600 text-white'
            }`}
          >
            {offlineMode ? <WifiOff className="h-4 w-4" /> : <Wifi className="h-4 w-4" />}
            {offlineMode ? 'โหมดออฟไลน์' : 'ออนไลน์'}
          </button>
          {offlineQueue.length > 0 && !offlineMode && (
            <button
              type="button"
              onClick={syncQueue}
              className="inline-flex items-center gap-1 rounded-xl bg-sky-500 px-3 py-2 text-xs font-bold text-slate-950"
            >
              <RefreshCw className="h-3.5 w-3.5" /> ซิงค์ ({offlineQueue.length})
            </button>
          )}
        </div>
      </div>

      {lastGps && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-900">
          <span className="font-semibold">
            พิกัดล่าสุดที่ส่งขึ้น Live Map: {lastGps.lat.toFixed(5)}, {lastGps.lng.toFixed(5)}
          </span>
          <span>
            {lastGps.speed_kmh} กม./ชม. • {lastGps.time}
          </span>
        </div>
      )}

      {message && (
        <div className="rounded-xl border border-teal-300 bg-teal-50 p-3.5 text-sm font-semibold text-teal-900">
          {message}
        </div>
      )}

      {!activeOrder ? (
        <div className="space-y-3">
          {jobs.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500">
              ยังไม่มีใบงานที่ได้รับมอบหมาย
            </div>
          ) : (
            jobs.map((job, idx) => (
              <div key={job.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white">
                        {job.route_sequence ?? idx + 1}
                      </span>
                      <span className="font-mono text-base font-bold text-slate-900">{job.tracking_number}</span>
                    </div>
                    <div className="mt-2 text-lg font-bold text-slate-900">{job.receiver_name}</div>
                    <div className="mt-0.5 flex items-start gap-1 text-sm text-slate-600">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      <span>{job.receiver_address}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-3 text-sm text-slate-700">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5" /> {job.receiver_phone}
                      </span>
                      {job.cod_amount > 0 && (
                        <span className="rounded bg-amber-100 px-2 py-0.5 font-bold text-amber-900">
                          เก็บ COD ฿{job.cod_amount.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_LABELS[job.status]?.color}`}>
                    {STATUS_LABELS[job.status]?.label}
                  </span>
                </div>

                {['assigned', 'out_for_delivery'].includes(job.status) && (
                  <div className="mt-4 grid grid-cols-2 gap-2.5">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${job.receiver_lat},${job.receiver_lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-slate-300 bg-slate-50 px-4 py-3 text-base font-bold text-slate-800 hover:bg-slate-100"
                    >
                      <Navigation className="h-5 w-5 text-sky-600" /> นำทาง
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveOrder(job);
                        setMode('delivered');
                      }}
                      className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-base font-bold text-white hover:bg-teal-800"
                    >
                      <CheckCircle2 className="h-5 w-5" /> ส่งงาน / e-POD
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-md">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <div className="font-mono text-sm font-bold text-teal-700">{activeOrder.tracking_number}</div>
              <div className="text-lg font-bold text-slate-900">{activeOrder.receiver_name}</div>
            </div>
            <button
              type="button"
              onClick={() => setActiveOrder(null)}
              className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-bold text-slate-700"
            >
              ย้อนกลับ
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setMode('delivered')}
              className={`flex min-h-12 items-center justify-center gap-2 rounded-xl font-bold ${
                mode === 'delivered' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              <CheckCircle2 className="h-5 w-5" /> ส่งสำเร็จ (e-POD)
            </button>
            <button
              type="button"
              onClick={() => setMode('failed')}
              className={`flex min-h-12 items-center justify-center gap-2 rounded-xl font-bold ${
                mode === 'failed' ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              <XCircle className="h-5 w-5" /> ส่งไม่สำเร็จ
            </button>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700">1. ถ่ายรูปหลักฐานสินค้า ณ จุดส่ง</label>
            <label className="mt-2 flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-100">
              <Camera className="h-5 w-5 text-teal-700" />
              <span>{photoData ? 'แนบรูปภาพเรียบร้อยแล้ว (เปลี่ยนรูป)' : 'แตะเพื่อถ่ายรูป / เลือกรูปภาพ'}</span>
              <input type="file" accept="image/*" capture="environment" onChange={handlePhotoChange} className="hidden" />
            </label>
          </div>

          {mode === 'delivered' ? (
            <>
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-sm font-bold text-slate-700">2. ลายเซ็นผู้รับสินค้า (เซ็นบนหน้าจอ)</label>
                  <button type="button" onClick={clearSignature} className="text-xs font-semibold text-rose-600">
                    ล้างลายเซ็น
                  </button>
                </div>
                <canvas
                  ref={canvasRef}
                  width={520}
                  height={160}
                  onPointerDown={startDraw}
                  onPointerMove={moveDraw}
                  onPointerUp={endDraw}
                  onPointerLeave={endDraw}
                  className="mt-2 w-full touch-none rounded-xl border-2 border-slate-300 bg-slate-50"
                />
              </div>

              {activeOrder.cod_amount > 0 && (
                <div>
                  <label className="block text-sm font-bold text-slate-700">
                    3. ช่องทางรับเงิน COD (฿{activeOrder.cod_amount.toLocaleString()})
                  </label>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('cash')}
                      className={`min-h-12 rounded-xl font-bold ${
                        paymentMethod === 'cash' ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      เงินสด
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('transfer')}
                      className={`min-h-12 rounded-xl font-bold ${
                        paymentMethod === 'transfer' ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      โอนเงิน / QR
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div>
              <label className="block text-sm font-bold text-slate-700">ระบุเหตุผลที่จัดส่งไม่สำเร็จ</label>
              <select
                value={failureReason}
                onChange={(e) => setFailureReason(e.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 text-base font-medium"
              >
                <option value="ติดต่อผู้รับไม่ได้">ติดต่อผู้รับไม่ได้</option>
                <option value="บ้านปิด / ไม่มีผู้รับ">บ้านปิด / ไม่มีผู้รับ</option>
                <option value="สินค้าชำรุดระหว่างขนส่ง">สินค้าชำรุดระหว่างขนส่ง</option>
                <option value="ที่อยู่ปลายทางไม่ถูกต้อง">ที่อยู่ปลายทางไม่ถูกต้อง</option>
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={handleSubmitEpod}
            className="flex min-h-14 w-full items-center justify-center rounded-xl bg-teal-700 text-lg font-bold text-white shadow-lg hover:bg-teal-800"
          >
            {offlineMode ? 'บันทึกลงเครื่อง (ออฟไลน์)' : 'ยืนยันส่งข้อมูล e-POD'}
          </button>
        </div>
      )}
    </div>
  );
}
