import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Printer, X } from 'lucide-react';

function SimpleBarcode({ code }) {
  const bars = [];
  for (let i = 0; i < code.length; i++) {
    const ch = code.charCodeAt(i);
    bars.push((ch % 3) + 1, ((ch >> 2) % 2) + 1, ((ch >> 4) % 3) + 1, 1);
  }
  let x = 4;
  const rects = bars.map((w, idx) => {
    const curX = x;
    x += w * 2 + (idx % 2 === 0 ? 1 : 2);
    return idx % 2 === 0 ? <rect key={idx} x={curX} y={0} width={w * 2} height={44} fill="#0f172a" /> : null;
  });

  return (
    <svg viewBox={`0 0 ${x + 4} 44`} className="h-11 w-full max-w-[260px]" aria-label={`Barcode ${code}`}>
      {rects}
    </svg>
  );
}

export function ShippingLabelModal({ order, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="no-print mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 className="text-lg font-bold text-slate-900">ใบปะหน้าพัสดุ (Shipping Label)</h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-800"
            >
              <Printer className="h-4 w-4" /> พิมพ์
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="ปิด"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="rounded-xl border-2 border-slate-900 p-4 text-sm">
          <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-teal-700">SwiftRoute Express</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900">{order.tracking_number}</div>
              <div className="mt-1 inline-block rounded bg-slate-900 px-2.5 py-0.5 text-xs font-bold text-white">
                ZONE: {order.zone_code}
              </div>
            </div>
            <QRCodeSVG value={order.tracking_number} size={76} />
          </div>

          <div className="my-3 flex flex-col items-center border-b border-dashed border-slate-300 pb-3">
            <SimpleBarcode code={order.tracking_number} />
            <span className="mt-1 font-mono text-xs text-slate-600">{order.tracking_number}</span>
          </div>

          <div className="grid grid-cols-1 gap-2 border-b border-slate-200 pb-3">
            <div>
              <span className="text-xs font-semibold text-slate-500">ผู้ส่ง (FROM):</span>
              <p className="font-semibold text-slate-900">
                {order.sender_name} ({order.sender_phone})
              </p>
              <p className="text-xs text-slate-600">{order.sender_address}</p>
            </div>
            <div>
              <span className="text-xs font-semibold text-slate-500">ผู้รับ (TO):</span>
              <p className="text-base font-bold text-slate-900">
                {order.receiver_name} ({order.receiver_phone})
              </p>
              <p className="text-xs text-slate-700">{order.receiver_address}</p>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between">
            <div className="text-xs text-slate-600">
              น้ำหนัก: <strong className="text-slate-900">{order.weight_kg} กก.</strong> | ค่าส่ง:{' '}
              <strong className="text-slate-900">฿{order.shipping_fee}</strong>
            </div>
            <div className="rounded-md bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">
              {order.cod_amount > 0 ? `COD: ฿${order.cod_amount.toLocaleString()}` : 'PAID / ไม่เก็บปลายทาง'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
