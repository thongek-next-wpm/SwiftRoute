import React, { useState } from 'react';
import { ShieldCheck, Truck, Warehouse, UserCheck, LogIn } from 'lucide-react';
import { apiFetch } from '../api';

const DEMO_ACCOUNTS = [
  { username: 'admin', label: 'Admin / ฝ่ายจัดส่ง', desc: 'จัดการออเดอร์, แผนที่, มอบหมายรถ, KPI', icon: ShieldCheck },
  { username: 'driver1', label: 'พนักงานขับรถ (วิชัย)', desc: 'ใบงานรายวัน, นำทาง, e-POD, โหมดออฟไลน์', icon: Truck },
  { username: 'warehouse1', label: 'พนักงานคลังสินค้า', desc: 'สแกนรับ-ปล่อยพัสดุ, คัดแยกโซนสายรถ', icon: Warehouse },
  { username: 'customer1', label: 'ลูกค้า / ร้านค้า', desc: 'สร้างรายการส่ง, คำนวณค่าส่ง, ประวัติจัดส่ง', icon: UserCheck },
];

export function LoginView({ onLoginSuccess }) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('password123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submitLogin = async (u, p) => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: u, password: p }),
      });
      onLoginSuccess(data.token, data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เข้าสู่ระบบไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 text-teal-700 font-bold text-lg">
          <LogIn className="h-5 w-5" />
          เข้าสู่ระบบตามสิทธิ์ (RBAC)
        </div>
        <p className="mt-1 text-sm text-slate-600">
          ใช้รหัสผ่านมาตรฐานสำหรับทดสอบ: <code className="rounded bg-slate-100 px-1.5 py-0.5">password123</code>
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitLogin(username, password);
          }}
          className="mt-5 space-y-4"
        >
          <div>
            <label className="block text-sm font-medium text-slate-700">ชื่อผู้ใช้ (Username)</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">รหัสผ่าน (Password)</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
              required
            />
          </div>
          {error && <p className="text-sm font-medium text-rose-600">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-teal-700 py-2.5 font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50"
          >
            {loading ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
          </button>
        </form>
      </div>

      <div className="space-y-3">
        <div className="text-sm font-semibold text-slate-700">เข้าสู่ระบบด่วนตามบทบาท (Quick Demo Login)</div>
        {DEMO_ACCOUNTS.map((acc) => {
          const Icon = acc.icon;
          return (
            <button
              key={acc.username}
              type="button"
              onClick={() => void submitLogin(acc.username, 'password123')}
              className="flex w-full items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-teal-500 hover:bg-teal-50/40"
            >
              <div className="rounded-xl bg-teal-100 p-2.5 text-teal-800">
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <div className="font-bold text-slate-900">{acc.label}</div>
                <div className="text-xs text-slate-600">{acc.desc}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
