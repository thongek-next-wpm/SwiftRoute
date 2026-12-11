import React, { useEffect, useState } from 'react';
import { BarChart3, Banknote, FileSpreadsheet, Bell, CheckCircle2, Printer } from 'lucide-react';
import { apiFetch } from '../api';

export function FinancePanel() {
  const [kpiData, setKpiData] = useState(null);
  const [codData, setCodData] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const loadAll = async () => {
    const [k, c, b, n] = await Promise.all([
      apiFetch('/finance/kpi'),
      apiFetch('/finance/cod'),
      apiFetch('/finance/billing'),
      apiFetch('/finance/notifications'),
    ]);
    setKpiData(k);
    setCodData(c);
    setInvoices(b.invoices);
    setNotifications(n.notifications);
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const settleCod = async (id) => {
    await apiFetch(`/finance/cod/${id}/settle`, { method: 'POST' });
    await loadAll();
  };

  const exportBillingCsv = () => {
    const header = 'Customer,TotalOrders,TotalWeightKg,ShippingFeeTHB,CodDeliveredTHB\n';
    const rows = invoices
      .map((r) => `"${r.sender_name}",${r.total_orders},${r.total_weight_kg},${r.total_shipping_fee},${r.total_cod_delivered}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'swiftroute-billing-summary.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">รายงาน KPI, การเงิน COD และสรุปบิล</h2>
          <p className="text-sm text-slate-600">ติดตามอัตราการส่งตรงเวลา ยอดเก็บเงินปลายทาง และออกใบแจ้งหนี้ลูกค้าองค์กร</p>
        </div>
        <div className="no-print flex gap-2">
          <button
            onClick={exportBillingCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" /> Export CSV
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Printer className="h-4 w-4" /> พิมพ์รายงาน PDF
          </button>
        </div>
      </div>

      {kpiData && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">อัตราการส่งสำเร็จ (On-Time Rate)</div>
            <div className="mt-1 text-3xl font-extrabold text-teal-700">{kpiData.kpi.on_time_delivery_rate}%</div>
            <div className="mt-1 text-xs text-slate-500">
              สำเร็จ {kpiData.kpi.delivered_count} / ทั้งหมด {kpiData.kpi.total_orders} งาน
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">รายได้ค่าขนส่งรวม</div>
            <div className="mt-1 text-3xl font-extrabold text-slate-900">
              ฿{kpiData.kpi.total_revenue.toLocaleString()}
            </div>
            <div className="mt-1 text-xs text-slate-500">กำลังนำส่ง {kpiData.kpi.in_transit_count} รายการ</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">ยอด COD รอกระทบยอดคืนร้านค้า</div>
            <div className="mt-1 text-3xl font-extrabold text-amber-600">
              ฿{(codData?.summary.pending_settlement ?? 0).toLocaleString()}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              โอนคืนแล้ว ฿{(codData?.summary.settled_total ?? 0).toLocaleString()}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">แจ้งเตือนอัตโนมัติ (LINE OA / SMS)</div>
            <div className="mt-1 text-3xl font-extrabold text-sky-700">{notifications.length}</div>
            <div className="mt-1 text-xs text-slate-500">ข้อความส่งถึงลูกค้าอัตโนมัติ</div>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 flex items-center gap-2 font-bold text-slate-900">
            <Banknote className="h-5 w-5 text-amber-600" /> รายการเก็บเงินปลายทาง (COD Settlement)
          </h3>
          <div className="space-y-2.5">
            {codData?.settlements.map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm">
                <div>
                  <div className="font-mono font-bold text-slate-900">{s.tracking_number}</div>
                  <div className="text-xs text-slate-600">
                    ร้านค้า: {s.sender_name} • คนขับ: {s.driver_name} ({s.payment_method})
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-slate-900">฿{s.amount.toLocaleString()}</span>
                  {s.status === 'collected' ? (
                    <button
                      onClick={() => settleCod(s.id)}
                      className="rounded-lg bg-teal-700 px-3 py-1 text-xs font-bold text-white hover:bg-teal-800"
                    >
                      โอนคืนร้านค้า
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" /> เคลียร์ยอดแล้ว
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 flex items-center gap-2 font-bold text-slate-900">
            <BarChart3 className="h-5 w-5 text-teal-700" /> สรุปบิลค่าขนส่งลูกค้าองค์กร
          </h3>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-2">ลูกค้า / ร้านค้า</th>
                <th className="py-2 text-right">จำนวน</th>
                <th className="py-2 text-right">ค่าขนส่ง</th>
                <th className="py-2 text-right">COD สำเร็จ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv) => (
                <tr key={inv.sender_name}>
                  <td className="py-2.5 font-semibold text-slate-900">{inv.sender_name}</td>
                  <td className="py-2.5 text-right">{inv.total_orders}</td>
                  <td className="py-2.5 text-right font-semibold text-teal-800">฿{inv.total_shipping_fee.toLocaleString()}</td>
                  <td className="py-2.5 text-right text-amber-700">฿{inv.total_cod_delivered.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-3 flex items-center gap-2 font-bold text-slate-900">
          <Bell className="h-5 w-5 text-sky-600" /> ประวัติการแจ้งเตือนอัตโนมัติ (FR-3.3 LINE OA / SMS)
        </h3>
        <div className="space-y-2">
          {notifications.map((n) => (
            <div key={n.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="rounded bg-emerald-600 px-2 py-0.5 font-bold text-white">{n.channel}</span>
                <span className="font-mono font-semibold text-slate-800">{n.tracking_number}</span>
                <span className="text-slate-700">{n.message}</span>
              </div>
              <span className="text-slate-500">{new Date(n.created_at).toLocaleString('th-TH')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
