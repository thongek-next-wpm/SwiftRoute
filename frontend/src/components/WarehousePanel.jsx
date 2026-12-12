import React, { useEffect, useRef, useState } from 'react';
import { ScanBarcode, AlertOctagon, CheckCircle2, Package, Camera, CameraOff } from 'lucide-react';
import { apiFetch } from '../api';

export function WarehousePanel() {
  const [trackingInput, setTrackingInput] = useState('SR-20261211-1004');
  const [action, setAction] = useState('check_in');
  const [expectedZone, setExpectedZone] = useState('all');
  const [zones, setZones] = useState([]);
  const [lastResult, setLastResult] = useState(null);
  const [summary, setSummary] = useState(null);

  // #8 Camera Barcode / QR Scanner state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraStatus, setCameraStatus] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanTimerRef = useRef(null);

  const loadSummary = async () => {
    const [sumRes, zRes] = await Promise.all([apiFetch('/warehouse/summary'), apiFetch('/orders/zones')]);
    setSummary(sumRes);
    setZones(zRes.zones);
  };

  useEffect(() => {
    void loadSummary();
    return () => stopCamera();
  }, []);

  const submitScan = async (codeToScan) => {
    const code = String(codeToScan || trackingInput).trim();
    if (!code) return;
    try {
      const res = await apiFetch('/warehouse/scan', {
        method: 'POST',
        body: JSON.stringify({
          tracking_number: code,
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

  const handleScan = async (e) => {
    e.preventDefault();
    await submitScan(trackingInput);
  };

  const stopCamera = () => {
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  const startCamera = async () => {
    setCameraStatus('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus('เบราว์เซอร์นี้ไม่รองรับการเปิดกล้อง (กรุณาใช้งานผ่าน HTTPS หรือมือถือ)');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraOpen(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 100);

      if ('BarcodeDetector' in window) {
        const detector = new window.BarcodeDetector({
          formats: ['qr_code', 'code_128', 'code_39', 'ean_13'],
        });
        setCameraStatus('กำลังเปิดกล้องสแกน QR / Barcode อัตโนมัติ...');
        scanTimerRef.current = setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const barcodes = await detector.detect(videoRef.current);
            if (barcodes.length > 0 && barcodes[0].rawValue) {
              const detected = barcodes[0].rawValue.trim().toUpperCase();
              setTrackingInput(detected);
              setCameraStatus(`สแกนพบรหัส: ${detected}`);
              stopCamera();
              await submitScan(detected);
            }
          } catch {
            // ignore transient frame errors
          }
        }, 500);
      } else {
        setCameraStatus('เปิดกล้องสำเร็จ (เบราว์เซอร์นี้ยังไม่รองรับ BarcodeDetector อัตโนมัติ สามารถพิมพ์รหัสหรือใช้เครื่องสแกนบาร์โค้ดแทนได้)');
      }
    } catch {
      setCameraStatus('ไม่สามารถเข้าถึงกล้องได้ กรุณาอนุญาตสิทธิ์กล้องในเบราว์เซอร์');
      stopCamera();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">จัดการคลังสินค้าและคัดแยกโซน (Warehouse & Hub)</h2>
          <p className="text-sm text-slate-600">สแกนบาร์โค้ด/QR ผ่านกล้องมือถือหรือเครื่องยิง เพื่อรับเข้าคลัง คัดแยกโซน และป้องกันขึ้นรถผิดสาย</p>
        </div>
        <button
          type="button"
          onClick={() => (cameraOpen ? stopCamera() : void startCamera())}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm transition ${
            cameraOpen
              ? 'bg-rose-600 text-white hover:bg-rose-700'
              : 'bg-teal-700 text-white hover:bg-teal-800'
          }`}
        >
          {cameraOpen ? <CameraOff className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
          {cameraOpen ? 'ปิดกล้องสแกน' : 'เปิดกล้องสแกน QR / Barcode'}
        </button>
      </div>

      {cameraStatus && (
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-semibold text-sky-900">
          {cameraStatus}
        </div>
      )}

      {cameraOpen && (
        <div className="overflow-hidden rounded-2xl border-2 border-teal-600 bg-slate-950 p-3 shadow-lg">
          <div className="relative mx-auto max-w-md overflow-hidden rounded-xl bg-black">
            <video ref={videoRef} playsInline muted className="h-64 w-full object-cover" />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-36 w-56 rounded-xl border-2 border-dashed border-amber-400 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-slate-300">เล็ง QR Code หรือ Barcode บนใบปะหน้าพัสดุให้อยู่ในกรอบ</p>
        </div>
      )}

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
