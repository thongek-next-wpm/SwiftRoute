import React, { useEffect, useState } from "react";
import {
  Package,
  Truck,
  Warehouse,
  BarChart3,
  Search,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  UserCog,
  Users,
  Plug,
} from "lucide-react";
import { apiFetch, getStoredToken, setStoredAuth } from "./api";
import { PublicTracking } from "./components/PublicTracking";
import { LoginView } from "./components/LoginView";
import { OrdersPanel } from "./components/OrdersPanel";
import { DispatchPanel } from "./components/DispatchPanel";
import { WarehousePanel } from "./components/WarehousePanel";
import { DriverPanel } from "./components/DriverPanel";
import { FinancePanel } from "./components/FinancePanel";
import { UsersPanel } from "./components/UsersPanel";
import { IntegrationsPanel } from "./components/IntegrationsPanel";

const ROLE_SWITCH_OPTIONS = [
  { username: "admin", label: "Admin / ฝ่ายจัดส่ง" },
  { username: "driver1", label: "คนขับรถ (วิชัย)" },
  { username: "warehouse1", label: "พนักงานคลังสินค้า" },
  { username: "customer1", label: "ลูกค้าองค์กร" },
];

export function App() {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem("swiftroute_user");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const defaultTabForRole = (u) => {
    if (!u) return "finance";
    if (u.role === "driver") return "driver";
    if (u.role === "warehouse") return "warehouse";
    if (u.role === "customer") return "orders";
    return "finance";
  };

  const [tab, setTab] = useState(() => defaultTabForRole(user));
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(!getStoredToken());
  const [signedOutManually, setSignedOutManually] = useState(false);

  // Auto-enter Back-Office as Admin on first load so it opens directly as a back-office system
  useEffect(() => {
    if (signedOutManually || getStoredToken()) {
      setBootstrapping(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const data = await apiFetch("/auth/login", {
          method: "POST",
          body: JSON.stringify({ username: "admin", password: "password123" }),
        });
        if (!cancelled) {
          setStoredAuth(data.token, data.user);
          setUser(data.user);
          setTab(defaultTabForRole(data.user));
        }
      } catch {
        // Backend offline -> fall back to login screen
      } finally {
        if (!cancelled) setBootstrapping(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [signedOutManually]);

  const handleLoginSuccess = (token, loggedInUser) => {
    setStoredAuth(token, loggedInUser);
    setUser(loggedInUser);
    setSignedOutManually(false);
    setTab(defaultTabForRole(loggedInUser));
  };

  const handleQuickSwitch = async (username) => {
    try {
      const data = await apiFetch("/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password: "password123" }),
      });
      handleLoginSuccess(data.token, data.user);
      setSidebarOpen(false);
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    setStoredAuth(null, null);
    setUser(null);
    setSignedOutManually(true);
    setTab("login");
  };

  if (bootstrapping) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-lg font-extrabold">
            SR
          </div>
          <p className="mt-3 text-sm text-slate-300">
            กำลังเข้าสู่ระบบหลังบ้าน SwiftRoute...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-100 px-4 py-10">
        <div className="mx-auto mb-6 max-w-4xl flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 font-extrabold text-white shadow">
            SR
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              SwiftRoute Back-Office
            </h1>
            <p className="text-xs text-slate-500">
              ระบบบริหารจัดการโลจิสติกส์และขนส่งครบวงจร
            </p>
          </div>
        </div>
        <LoginView onLoginSuccess={handleLoginSuccess} />
      </div>
    );
  }

  const navItems = [
    {
      key: "finance",
      label: "แดชบอร์ด KPI & การเงิน",
      icon: BarChart3,
      visible: user.role === "admin",
    },
    {
      key: "orders",
      label: "คำสั่งซื้อ & ใบปะหน้า",
      icon: Package,
      visible: ["admin", "customer"].includes(user.role),
    },
    {
      key: "dispatch",
      label: "จัดรถ & Live Map",
      icon: Truck,
      visible: user.role === "admin",
    },
    {
      key: "warehouse",
      label: "คลังสินค้า & สแกนโซน",
      icon: Warehouse,
      visible: ["admin", "warehouse"].includes(user.role),
    },
    {
      key: "driver",
      label: "งานคนขับ & e-POD",
      icon: Truck,
      visible: ["admin", "driver"].includes(user.role),
    },
    {
      key: "users",
      label: "จัดการผู้ใช้งาน (RBAC)",
      icon: Users,
      visible: user.role === "admin",
    },
    {
      key: "integrations",
      label: "เชื่อมต่อภายนอก & API",
      icon: Plug,
      visible: user.role === "admin",
    },
    { key: "tracking", label: "ตรวจสอบเลขพัสดุ", icon: Search, visible: true },
  ].filter((n) => n.visible);

  const currentTitle =
    navItems.find((n) => n.key === tab)?.label ?? "SwiftRoute Back-Office";

  return (
    <div className="flex min-h-screen bg-slate-100">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Back-Office Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-slate-950 text-slate-100 transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 font-extrabold text-white shadow">
              SR
            </div>
            <div>
              <div className="text-base font-extrabold tracking-tight text-white">
                SwiftRoute
              </div>
              <div className="text-[11px] font-medium text-teal-400">
                Back-Office Console
              </div>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 lg:hidden"
            aria-label="ปิดเมนู"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            เมนูหลัก (Modules)
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => {
                  setTab(item.key);
                  setSidebarOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? "bg-teal-600 text-white shadow-sm"
                    : "text-slate-300 hover:bg-slate-900 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Role switcher & User Profile in Sidebar Footer */}
        <div className="border-t border-slate-800 p-4 space-y-3">
          <div>
            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
              <UserCog className="h-3.5 w-3.5" /> สลับสิทธิ์ผู้ใช้งาน (RBAC)
            </label>
            <select
              value={user.username}
              onChange={(e) => void handleQuickSwitch(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 focus:border-teal-500 focus:outline-none"
            >
              {ROLE_SWITCH_OPTIONS.map((opt) => (
                <option key={opt.username} value={opt.username}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-900 px-3 py-2.5">
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-white">
                {user.full_name}
              </div>
              <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-teal-400">
                <ShieldCheck className="h-3 w-3" /> {user.role}
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="ออกจากระบบ"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Back-Office Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 shadow-xs lg:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
              aria-label="เปิดเมนู"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-bold text-slate-900 sm:text-lg">
                {currentTitle}
              </h1>
              <p className="text-xs text-slate-500">
                SwiftRoute Logistics Management System
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700 border border-emerald-200">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              ระบบพร้อมใช้งาน
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">
          {tab === "finance" && <FinancePanel />}
          {tab === "orders" && <OrdersPanel />}
          {tab === "dispatch" && <DispatchPanel />}
          {tab === "warehouse" && <WarehousePanel />}
          {tab === "driver" && <DriverPanel />}
          {tab === "users" && <UsersPanel />}
          {tab === "integrations" && <IntegrationsPanel />}
          {tab === "tracking" && <PublicTracking />}
        </main>
      </div>
    </div>
  );
}

export default App;
