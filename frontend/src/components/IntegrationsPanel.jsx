import React, { useEffect, useState } from 'react';
import { KeyRound, Webhook, Bell, Cloud, Database, Map, Plus, Trash2, Send, Copy, Check, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiFetch } from '../api';
import { getLocalMapsApiKey, setLocalMapsApiKey } from '../utils/googleMapsLoader';

export function IntegrationsPanel() {
  const [status, setStatus] = useState(null);
  const [apiKeys, setApiKeys] = useState([]);
  const [webhooks, setWebhooks] = useState([]);
  const [newKeyName, setNewKeyName] = useState('');
  const [newlyCreatedKey, setNewlyCreatedKey] = useState('');
  const [copied, setCopied] = useState(false);

  const [hookName, setHookName] = useState('');
  const [hookUrl, setHookUrl] = useState('');
  const [message, setMessage] = useState('');
  const [browserMapsKey, setBrowserMapsKey] = useState(() => getLocalMapsApiKey());
  const [mapsTestResult, setMapsTestResult] = useState(null);
  const [testingMaps, setTestingMaps] = useState(false);

  const loadAll = async () => {
    const [s, k, w] = await Promise.all([
      apiFetch('/integrations/status'),
      apiFetch('/integrations/api-keys'),
      apiFetch('/integrations/webhooks'),
    ]);
    setStatus(s);
    setApiKeys(k.api_keys);
    setWebhooks(w.webhooks);
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleCreateKey = async (e) => {
    e.preventDefault();
    if (!newKeyName.trim()) return;
    const res = await apiFetch('/integrations/api-keys', {
      method: 'POST',
      body: JSON.stringify({ name: newKeyName }),
    });
    setNewlyCreatedKey(res.plain_key);
    setNewKeyName('');
    setMessage(`สร้าง API Key "${res.api_key.name}" เรียบร้อย — กรุณาคัดลอกเก็บไว้ทันที`);
    await loadAll();
  };

  const toggleKey = async (k) => {
    await apiFetch(`/integrations/api-keys/${k.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: k.is_active ? 0 : 1 }),
    });
    await loadAll();
  };

  const handleCreateWebhook = async (e) => {
    e.preventDefault();
    if (!hookName.trim() || !hookUrl.trim()) return;
    await apiFetch('/integrations/webhooks', {
      method: 'POST',
      body: JSON.stringify({ name: hookName, target_url: hookUrl }),
    });
    setHookName('');
    setHookUrl('');
    setMessage('เพิ่ม Outbound Webhook เรียบร้อยแล้ว');
    await loadAll();
  };

  const deleteWebhook = async (id) => {
    await apiFetch(`/integrations/webhooks/${id}`, { method: 'DELETE' });
    await loadAll();
  };

  const testLineNotify = async () => {
    const res = await apiFetch('/integrations/line/test', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    setMessage(`ทดสอบส่ง LINE OA แล้ว (สถานะ: ${res.result.status})`);
  };

  const testGoogleMaps = async () => {
    setTestingMaps(true);
    try {
      const res = await apiFetch('/maps/test', { method: 'POST' });
      setMapsTestResult(res);
      setMessage(res.message);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'ทดสอบ Google Maps ไม่สำเร็จ');
    } finally {
      setTestingMaps(false);
    }
  };

  const handleSaveBrowserMapsKey = (e) => {
    e.preventDefault();
    setLocalMapsApiKey(browserMapsKey);
    setMessage(
      browserMapsKey.trim()
        ? 'บันทึก Google Maps JS API Key สำหรับเบราว์เซอร์แล้ว (เปิดหน้าแผนที่เพื่อใช้งาน Interactive Maps ได้ทันที)'
        : 'ล้าง Google Maps API Key ในเบราว์เซอร์แล้ว (ระบบจะใช้ค่าจาก .env หรือโหมด Embed)'
    );
  };

  const copyKey = () => {
    if (!newlyCreatedKey) return;
    void navigator.clipboard.writeText(newlyCreatedKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">เชื่อมต่อระบบภายนอก (Open API, Webhooks & Cloud Services)</h2>
          <p className="text-sm text-slate-600">จัดการ API Keys สำหรับ ERP/ร้านค้า, Outbound Webhooks, LINE OA, S3/R2, PostGIS และ Google Maps</p>
        </div>
        <button
          onClick={testLineNotify}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          <Send className="h-4 w-4" /> ทดสอบส่ง LINE OA
        </button>
      </div>

      {message && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm font-medium text-teal-900">
          {message}
        </div>
      )}

      {/* Integration Status Cards (#7, #9, #11, #12) */}
      {status && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
              <Bell className="h-4 w-4 text-emerald-600" /> LINE Messaging API (#7)
            </div>
            <div className="mt-2 text-sm font-bold text-slate-900">
              {status.line_messaging.configured ? 'เชื่อมต่อจริง (Live)' : 'โหมดจำลอง (รอ Token ใน .env)'}
            </div>
            <div className="mt-1 text-xs text-slate-500">Webhook: POST /api/integrations/webhooks/line</div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
              <Cloud className="h-4 w-4 text-sky-600" /> e-POD Cloud Storage (#9)
            </div>
            <div className="mt-2 text-sm font-bold text-slate-900">
              {status.cloud_storage.configured ? 'S3 / Cloudflare R2 (Live)' : 'Local Disk (/uploads/epods)'}
            </div>
            <div className="mt-1 text-xs text-slate-500">Bucket: {status.cloud_storage.bucket}</div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
              <Database className="h-4 w-4 text-indigo-600" /> Database / PostGIS (#11)
            </div>
            <div className="mt-2 text-sm font-bold text-slate-900">
              Active: {status.database.active_client.toUpperCase()}
            </div>
            <div className="mt-1 text-xs text-slate-500">PostGIS Schema & Docker พร้อมใช้งาน</div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
              <Map className="h-4 w-4 text-amber-600" /> Google Maps Platform (#12)
            </div>
            <div className="mt-2 text-sm font-bold text-slate-900">
              {status.google_maps.configured
                ? 'Google Maps API (Live)'
                : browserMapsKey
                  ? 'Maps JS Key (Browser)'
                  : 'Built-in Haversine + Embed'}
            </div>
            <div className="mt-1 text-xs text-slate-500">Directions • Geocoding • Distance • JS Map</div>
          </div>
        </div>
      )}

      {/* #12 Google Maps Platform Configuration & Diagnostics */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-bold text-slate-900">
              <Map className="h-5 w-5 text-amber-600" /> ตั้งค่าและทดสอบ Google Maps Platform API
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              รองรับ Maps JavaScript API (หมุดรถ/เส้นทางแบบโต้ตอบ), Geocoding API (แปลงที่อยู่เป็นพิกัด), Distance Matrix API และ Directions API
            </p>
          </div>
          <button
            type="button"
            onClick={testGoogleMaps}
            disabled={testingMaps}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
          >
            <Map className="h-4 w-4" /> {testingMaps ? 'กำลังทดสอบ...' : 'ทดสอบเชื่อมต่อ Backend API'}
          </button>
        </div>

        <form onSubmit={handleSaveBrowserMapsKey} className="flex flex-col gap-2 sm:flex-row">
          <input
            type="password"
            value={browserMapsKey}
            onChange={(e) => setBrowserMapsKey(e.target.value)}
            placeholder="วาง Google Maps API Key (AIza...) เพื่อทดสอบแผนที่ Interactive บนเบราว์เซอร์ทันที"
            className="flex-1 rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            บันทึก Key เบราว์เซอร์
          </button>
          {browserMapsKey && (
            <button
              type="button"
              onClick={() => {
                setBrowserMapsKey('');
                setLocalMapsApiKey('');
                setMessage('ล้าง Google Maps API Key ในเบราว์เซอร์แล้ว');
              }}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              ล้างค่า
            </button>
          )}
        </form>

        {mapsTestResult && (
          <div
            className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
              mapsTestResult.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            {mapsTestResult.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
            )}
            <div>
              <div className="font-bold">
                สถานะ: {mapsTestResult.status} — {mapsTestResult.message}
              </div>
              {mapsTestResult.sample_result && (
                <div className="mt-0.5 text-emerald-800">
                  ตัวอย่างผลลัพธ์: {mapsTestResult.sample_result.formatted_address} ({mapsTestResult.sample_result.location?.lat}, {mapsTestResult.sample_result.location?.lng})
                </div>
              )}
            </div>
          </div>
        )}

        <div className="rounded-xl bg-slate-900 p-3 font-mono text-[11px] text-teal-200">
          <div># สำหรับใช้งานเต็มรูปแบบบน Server (backend/.env)</div>
          <div className="mt-1 text-slate-300">GOOGLE_MAPS_API_KEY=AIzaSy...</div>
          <div className="mt-1 text-slate-400">
            # เปิดใช้ API ใน Google Cloud Console: Maps JavaScript API, Directions API, Geocoding API, Distance Matrix API
          </div>
        </div>
      </div>

      {/* #13 Open API Keys & Outbound Webhooks */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="flex items-center gap-2 font-bold text-slate-900">
            <KeyRound className="h-5 w-5 text-teal-700" /> Open API Keys (สำหรับ ERP / ร้านค้า)
          </h3>

          <form onSubmit={handleCreateKey} className="flex gap-2">
            <input
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="ชื่อระบบที่เชื่อมต่อ เช่น Shopee ERP, WMS กลาง..."
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
              required
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              <Plus className="h-4 w-4" /> สร้าง Key
            </button>
          </form>

          {newlyCreatedKey && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs">
              <div className="font-bold text-amber-900">API Key ใหม่ (แสดงเพียงครั้งเดียว):</div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <code className="break-all font-mono text-slate-900">{newlyCreatedKey}</code>
                <button
                  type="button"
                  onClick={copyKey}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-white"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'คัดลอกแล้ว' : 'คัดลอก'}
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {apiKeys.length === 0 ? (
              <p className="text-xs text-slate-500">ยังไม่มี API Key — กดสร้าง Key เพื่อเริ่มเชื่อมต่อ `/api/v1/orders`</p>
            ) : (
              apiKeys.map((k) => (
                <div key={k.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs">
                  <div>
                    <div className="font-bold text-slate-900">{k.name}</div>
                    <div className="font-mono text-slate-500">{k.key_prefix}••••••••••</div>
                  </div>
                  <button
                    onClick={() => void toggleKey(k)}
                    className={`rounded-lg px-2.5 py-1 font-semibold ${
                      k.is_active ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {k.is_active ? 'เพิกถอน' : 'เปิดใช้งาน'}
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="rounded-xl bg-slate-900 p-3 font-mono text-[11px] text-teal-200">
            <div># ตัวอย่างยิงออเดอร์ผ่าน Open API</div>
            <div className="mt-1 text-slate-300">
              POST /api/v1/orders (Header: X-API-Key: sr_live_...)
            </div>
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="flex items-center gap-2 font-bold text-slate-900">
            <Webhook className="h-5 w-5 text-indigo-600" /> Outbound Webhooks (แจ้งสถานะกลับ ERP)
          </h3>

          <form onSubmit={handleCreateWebhook} className="space-y-2">
            <input
              value={hookName}
              onChange={(e) => setHookName(e.target.value)}
              placeholder="ชื่อ Webhook เช่น ERP Order Callback"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              required
            />
            <div className="flex gap-2">
              <input
                type="url"
                value={hookUrl}
                onChange={(e) => setHookUrl(e.target.value)}
                placeholder="https://erp.example.com/webhooks/swiftroute"
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                required
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" /> เพิ่ม
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {webhooks.length === 0 ? (
              <p className="text-xs text-slate-500">ยังไม่มี Outbound Webhook ที่ลงทะเบียนไว้</p>
            ) : (
              webhooks.map((w) => (
                <div key={w.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs">
                  <div className="min-w-0 pr-2">
                    <div className="font-bold text-slate-900">{w.name}</div>
                    <div className="truncate font-mono text-slate-500">{w.target_url}</div>
                    {w.last_status && (
                      <div className="mt-0.5 text-[10px] text-teal-700">สถานะล่าสุด: {w.last_status}</div>
                    )}
                  </div>
                  <button
                    onClick={() => void deleteWebhook(w.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="ลบ Webhook"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
