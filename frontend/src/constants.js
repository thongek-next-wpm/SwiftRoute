export const STATUS_LABELS = {
  created: { label: 'สร้างรายการแล้ว', color: 'bg-slate-100 text-slate-700' },
  in_warehouse: { label: 'ถึงศูนย์คัดแยก', color: 'bg-sky-100 text-sky-800' },
  sorted: { label: 'คัดแยกโซนแล้ว', color: 'bg-indigo-100 text-indigo-800' },
  assigned: { label: 'มอบหมายรถแล้ว', color: 'bg-amber-100 text-amber-800' },
  out_for_delivery: { label: 'กำลังนำส่ง', color: 'bg-orange-100 text-orange-800' },
  delivered: { label: 'ส่งสำเร็จ (e-POD)', color: 'bg-emerald-100 text-emerald-800' },
  failed: { label: 'ส่งไม่สำเร็จ', color: 'bg-rose-100 text-rose-800' },
};
