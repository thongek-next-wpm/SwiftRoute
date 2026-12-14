/**
 * In-browser Mock API for GitHub Pages Live Demo mode (when no Node.js backend is running).
 * Keeps all Back-Office modules 100% interactive in the browser!
 */
const ZONES = [
  { code: 'BKK-C', name: 'กรุงเทพฯ ชั้นใน (Central Bangkok)', baseFee: 45, perKgFee: 12, centerLat: 13.7563, centerLng: 100.5018 },
  { code: 'BKK-N', name: 'กรุงเทพฯ เหนือ / ดอนเมือง', baseFee: 55, perKgFee: 14, centerLat: 13.8805, centerLng: 100.5945 },
  { code: 'BKK-E', name: 'กรุงเทพฯ ตะวันออก / บางนา', baseFee: 55, perKgFee: 14, centerLat: 13.6682, centerLng: 100.6347 },
  { code: 'BKK-S', name: 'ธนบุรี / พระราม 2', baseFee: 55, perKgFee: 14, centerLat: 13.6899, centerLng: 100.4648 },
  { code: 'NONTHABURI', name: 'นนทบุรี', baseFee: 65, perKgFee: 15, centerLat: 13.8591, centerLng: 100.5217 },
  { code: 'SAMUTPRAKARN', name: 'สมุทรปราการ', baseFee: 65, perKgFee: 15, centerLat: 13.5991, centerLng: 100.5998 },
  { code: 'CHONBURI', name: 'ชลบุรี / EEC', baseFee: 110, perKgFee: 20, centerLat: 13.3611, centerLng: 100.9847 },
];

const state = {
  users: [
    { id: 1, username: 'admin', full_name: 'สมชาย ใจดี (Dispatcher)', role: 'admin', phone: '081-111-0001', email: 'admin@swiftroute.th', is_active: 1 },
    { id: 2, username: 'driver1', full_name: 'วิชัย ขับไว', role: 'driver', phone: '081-222-0001', email: 'vichai@swiftroute.th', is_active: 1 },
    { id: 3, username: 'driver2', full_name: 'สมศักดิ์ ตรงเวลา', role: 'driver', phone: '081-222-0002', email: 'somsak@swiftroute.th', is_active: 1 },
    { id: 4, username: 'warehouse1', full_name: 'นภา คลังสินค้า', role: 'warehouse', phone: '081-333-0001', email: 'napa@swiftroute.th', is_active: 1 },
    { id: 5, username: 'customer1', full_name: 'บริษัท สยามอีคอมเมิร์ซ จำกัด', role: 'customer', phone: '081-444-0001', email: 'orders@siamshop.th', is_active: 1 },
  ],
  vehicles: [
    { id: 1, plate_number: '1กข-4589 กทม', vehicle_type: 'รถกระบะตู้ทึบ (4-Wheel Box)', max_weight_kg: 1200, zone_code: 'BKK-C', status: 'on_route', current_lat: 13.7468, current_lng: 100.5349, tax_due_date: '2026-12-25', maintenance_due_date: '2026-12-18', driver_id: 2, driver_name: 'วิชัย ขับไว', tax_alert: true, tax_days_remaining: 11, maintenance_alert: true, maintenance_days_remaining: 4 },
    { id: 2, plate_number: '2ฒณ-8812 กทม', vehicle_type: 'รถตู้ทึบ (Van)', max_weight_kg: 800, zone_code: 'BKK-E', status: 'on_route', current_lat: 13.6712, current_lng: 100.6085, tax_due_date: '2027-03-15', maintenance_due_date: '2027-01-10', driver_id: 3, driver_name: 'สมศักดิ์ ตรงเวลา', tax_alert: false, tax_days_remaining: 91, maintenance_alert: false, maintenance_days_remaining: 27 },
    { id: 3, plate_number: '70-3321 ชลบุรี', vehicle_type: 'รถบรรทุก 6 ล้อ (6-Wheel)', max_weight_kg: 4500, zone_code: 'CHONBURI', status: 'available', current_lat: 13.7563, current_lng: 100.5018, tax_due_date: '2027-05-01', maintenance_due_date: '2026-12-20', driver_id: null, driver_name: null, tax_alert: false, tax_days_remaining: 138, maintenance_alert: true, maintenance_days_remaining: 6 },
  ],
  orders: [
    { id: 1, tracking_number: 'SR-20261211-1001', customer_id: 5, sender_name: 'บริษัท สยามอีคอมเมิร์ซ จำกัด', sender_phone: '081-444-0001', sender_address: '99 ถ.สีลม เขตบางรัก กทม.', receiver_name: 'คุณมานี รักเรียน', receiver_phone: '089-111-2233', receiver_address: '45/2 ซ.สุขุมวิท 21 (อโศก) เขตวัฒนา กทม.', receiver_lat: 13.7385, receiver_lng: 100.5614, zone_code: 'BKK-C', weight_kg: 3.5, volume_cm3: 12000, cod_amount: 1250, shipping_fee: 106, status: 'out_for_delivery', vehicle_id: 1, driver_id: 2, driver_name: 'วิชัย ขับไว', vehicle_plate: '1กข-4589 กทม', route_sequence: 1, created_at: new Date().toISOString() },
    { id: 2, tracking_number: 'SR-20261211-1002', customer_id: 5, sender_name: 'บริษัท สยามอีคอมเมิร์ซ จำกัด', sender_phone: '081-444-0001', sender_address: '99 ถ.สีลม เขตบางรัก กทม.', receiver_name: 'คุณปิติ พาณิชย์', receiver_phone: '089-222-3344', receiver_address: '128 ถ.พระราม 4 เขตปทุมวัน กทม.', receiver_lat: 13.7327, receiver_lng: 100.5305, zone_code: 'BKK-C', weight_kg: 2.0, volume_cm3: 8000, cod_amount: 0, shipping_fee: 57, status: 'out_for_delivery', vehicle_id: 1, driver_id: 2, driver_name: 'วิชัย ขับไว', vehicle_plate: '1กข-4589 กทม', route_sequence: 2, created_at: new Date().toISOString() },
    { id: 3, tracking_number: 'SR-20261211-1003', customer_id: 5, sender_name: 'ร้านค้าปลีกไทยเจริญ', sender_phone: '086-555-7788', sender_address: '12 ถ.ลาดพร้าว กทม.', receiver_name: 'คุณวีระ ชัยชนะ', receiver_phone: '087-999-1122', receiver_address: '500 ถ.บางนา-ตราด เขตบางนา กทม.', receiver_lat: 13.6682, receiver_lng: 100.6347, zone_code: 'BKK-E', weight_kg: 12.5, volume_cm3: 35000, cod_amount: 3400, shipping_fee: 291, status: 'sorted', vehicle_id: null, driver_id: null, route_sequence: null, created_at: new Date().toISOString() },
    { id: 4, tracking_number: 'SR-20261211-1004', customer_id: 5, sender_name: 'บริษัท สยามอีคอมเมิร์ซ จำกัด', sender_phone: '081-444-0001', sender_address: '99 ถ.สีลม เขตบางรัก กทม.', receiver_name: 'คุณสุดา งามดี', receiver_phone: '085-444-9900', receiver_address: '88/9 ถ.รัตนาธิเบศร์ จ.นนทบุรี', receiver_lat: 13.8591, receiver_lng: 100.5217, zone_code: 'NONTHABURI', weight_kg: 5.0, volume_cm3: 15000, cod_amount: 890, shipping_fee: 143, status: 'created', vehicle_id: null, driver_id: null, route_sequence: null, created_at: new Date().toISOString() },
    { id: 5, tracking_number: 'SR-20261210-0998', customer_id: 5, sender_name: 'บริษัท สยามอีคอมเมิร์ซ จำกัด', sender_phone: '081-444-0001', sender_address: '99 ถ.สีลม เขตบางรัก กทม.', receiver_name: 'คุณกิตติ สุขสันต์', receiver_phone: '081-777-8899', receiver_address: '222 ถ.ศรีนครินทร์ เขตประเวศ กทม.', receiver_lat: 13.6924, receiver_lng: 100.6481, zone_code: 'BKK-E', weight_kg: 4.0, volume_cm3: 10000, cod_amount: 2500, shipping_fee: 147, status: 'delivered', vehicle_id: 2, driver_id: 3, driver_name: 'สมศักดิ์ ตรงเวลา', vehicle_plate: '2ฒณ-8812 กทม', route_sequence: 1, created_at: new Date().toISOString() },
  ],
  codSettlements: [
    { id: 1, order_id: 5, tracking_number: 'SR-20261210-0998', sender_name: 'บริษัท สยามอีคอมเมิร์ซ จำกัด', receiver_name: 'คุณกิตติ สุขสันต์', driver_name: 'สมศักดิ์ ตรงเวลา', amount: 2500, payment_method: 'transfer', status: 'collected' },
  ],
  notifications: [
    { id: 1, tracking_number: 'SR-20261211-1001', channel: 'LINE_OA', recipient: '089-111-2233', message: 'พัสดุ SR-20261211-1001 กำลังนำส่งถึงคุณภายในวันนี้ (ยอด COD 1,250 บาท)', created_at: new Date().toISOString() },
  ],
};

function calcFee({ weight_kg = 1, volume_cm3 = 2000, zone_code = 'BKK-C', cod_amount = 0 }) {
  const z = ZONES.find((item) => item.code === zone_code) || ZONES[0];
  const chargeableWeightKg = Number(Math.max(Number(weight_kg) || 1, (Number(volume_cm3) || 0) / 5000).toFixed(2));
  const extraKg = Math.max(0, Math.ceil(chargeableWeightKg - 1));
  const codFee = Number(cod_amount) > 0 ? Math.max(15, Math.round(Number(cod_amount) * 0.02)) : 0;
  return {
    chargeableWeightKg,
    baseFee: z.baseFee,
    weightFee: extraKg * z.perKgFee,
    codFee,
    totalFee: z.baseFee + extraKg * z.perKgFee + codFee,
  };
}

export async function mockApiFetch(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(options.body) : {};
  const [pathname, queryStr] = path.split('?');
  const params = new URLSearchParams(queryStr || '');

  // Auth
  if (pathname === '/auth/login' && method === 'POST') {
    const user = state.users.find((u) => u.username === body.username);
    if (!user) throw new Error('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
    if (user.is_active === 0) throw new Error('บัญชีผู้ใช้นี้ถูกระงับการใช้งาน');
    return { token: `demo-token-${user.username}`, user };
  }
  if (pathname === '/auth/drivers') {
    return { drivers: state.users.filter((u) => u.role === 'driver') };
  }

  // Zones & Fee
  if (pathname === '/orders/zones') return { zones: ZONES };
  if (pathname === '/orders/calculate-fee') return calcFee(body);

  // Public Tracking
  if (pathname.startsWith('/orders/track/')) {
    const code = decodeURIComponent(pathname.replace('/orders/track/', '')).toUpperCase();
    const order = state.orders.find((o) => o.tracking_number.toUpperCase() === code);
    if (!order) throw new Error(`ไม่พบหมายเลขพัสดุ ${code}`);
    return {
      order,
      timeline: [
        { id: 2, status: order.status, location: `โซน ${order.zone_code}`, description: `สถานะล่าสุด: ${order.status}`, actor_name: order.driver_name || 'SwiftRoute Hub', created_at: order.created_at },
        { id: 1, status: 'created', location: 'ระบบออนไลน์', description: 'สร้างรายการส่งพัสดุเรียบร้อย', actor_name: order.sender_name, created_at: order.created_at },
      ],
      epod: order.status === 'delivered' ? { type: 'delivered', gps_lat: order.receiver_lat, gps_lng: order.receiver_lng, captured_at: order.created_at } : null,
    };
  }

  // Orders CRUD
  if (pathname === '/orders' && method === 'GET') {
    const status = params.get('status') || 'all';
    const search = (params.get('search') || '').toLowerCase();
    const filtered = state.orders.filter((o) => {
      if (status !== 'all' && o.status !== status) return false;
      if (search && !`${o.tracking_number} ${o.receiver_name} ${o.sender_name}`.toLowerCase().includes(search)) return false;
      return true;
    });
    return { orders: filtered };
  }
  if (pathname === '/orders' && method === 'POST') {
    const z = ZONES.find((item) => item.code === body.zone_code) || ZONES[0];
    const fee = calcFee(body);
    const created = {
      id: state.orders.length + 1,
      tracking_number: `SR-DEMO-${String(1000 + state.orders.length + 1)}`,
      ...body,
      receiver_lat: Number(body.receiver_lat) || z.centerLat,
      receiver_lng: Number(body.receiver_lng) || z.centerLng,
      shipping_fee: fee.totalFee,
      status: 'created',
      created_at: new Date().toISOString(),
    };
    state.orders.unshift(created);
    return { order: created, fee_breakdown: fee };
  }
  if (pathname === '/orders/import' && method === 'POST') {
    const items = Array.isArray(body.items) ? body.items : [];
    items.forEach((item) => {
      const fee = calcFee(item);
      state.orders.unshift({
        id: state.orders.length + 1,
        tracking_number: `SR-CSV-${String(1000 + state.orders.length + 1)}`,
        sender_name: item.sender_name || 'CSV Import',
        sender_phone: '-',
        sender_address: '-',
        receiver_name: item.receiver_name,
        receiver_phone: item.receiver_phone || '-',
        receiver_address: item.receiver_address,
        receiver_lat: 13.7563,
        receiver_lng: 100.5018,
        zone_code: item.zone_code || 'BKK-C',
        weight_kg: Number(item.weight_kg) || 1,
        cod_amount: Number(item.cod_amount) || 0,
        shipping_fee: fee.totalFee,
        status: 'created',
        created_at: new Date().toISOString(),
      });
    });
    return { imported_count: items.length };
  }

  // Dispatch & Google Maps
  if (pathname === '/maps/config' || pathname === '/dispatch/maps-config') {
    return { configured: false, api_key: '', provider: 'demo_embed' };
  }
  if (pathname === '/maps/geocode' || pathname === '/dispatch/geocode') {
    const z = ZONES.find((item) => item.code === body.zone_code) || ZONES[0];
    return { lat: z.centerLat, lng: z.centerLng, formatted_address: body.address, provider: 'demo_zone' };
  }
  if (pathname === '/maps/distance' || pathname === '/dispatch/distance') {
    return { distance_km: 12.4, distance_text: '12.4 กม.', duration_min: 24, duration_text: '24 นาที', provider: 'demo_haversine' };
  }
  if (pathname === '/integrations/status') {
    return {
      database: { active_client: 'demo_browser', postgis_schema_ready: true, postgres_configured: false },
      line_messaging: { configured: false, webhook_secret_configured: false, default_user_configured: false },
      cloud_storage: { provider: 'demo_browser', bucket: 'demo:in-memory', configured: false },
      google_maps: { provider: 'demo_embed', configured: false },
    };
  }
  if (pathname === '/integrations/api-keys' && method === 'GET') return { api_keys: [] };
  if (pathname === '/integrations/api-keys' && method === 'POST') {
    return { api_key: { id: 1, name: body.name || 'Demo ERP', key_prefix: 'sr_live_demo', is_active: 1 }, plain_key: 'sr_live_demo_1234567890abcdef' };
  }
  if (pathname === '/integrations/webhooks' && method === 'GET') return { webhooks: [] };
  if (pathname === '/integrations/webhooks' && method === 'POST') {
    return { webhook: { id: 1, name: body.name, target_url: body.target_url, is_active: 1, last_status: 'demo_ok' } };
  }
  if (pathname === '/integrations/line/test' && method === 'POST') {
    return { result: { id: 99, channel: 'LINE_OA', status: 'simulated_demo' } };
  }
  if (pathname === '/dispatch/vehicles') {
    const vehicles = state.vehicles.map((v) => {
      const active = state.orders.filter((o) => o.vehicle_id === v.id && ['assigned', 'out_for_delivery'].includes(o.status));
      return {
        ...v,
        active_orders_count: active.length,
        current_load_kg: Number(active.reduce((s, o) => s + Number(o.weight_kg || 0), 0).toFixed(1)),
      };
    });
    return { vehicles };
  }
  if (pathname === '/dispatch/maps-config') {
    return { configured: false, api_key: '', provider: 'demo_embed' };
  }
  if (pathname === '/dispatch/geocode') {
    const z = ZONES.find((item) => item.code === body.zone_code) || ZONES[0];
    return { lat: z.centerLat, lng: z.centerLng, formatted_address: body.address, provider: 'demo_zone' };
  }
  if (pathname === '/dispatch/assign' && method === 'POST') {
    const v = state.vehicles.find((x) => x.id === Number(body.vehicle_id));
    const d = state.users.find((x) => x.id === Number(body.driver_id));
    (body.order_ids || []).forEach((id) => {
      const o = state.orders.find((x) => x.id === Number(id));
      if (o) {
        o.vehicle_id = v?.id || null;
        o.driver_id = d?.id || null;
        o.driver_name = d?.full_name || null;
        o.vehicle_plate = v?.plate_number || null;
        o.status = 'assigned';
      }
    });
    return { assigned_count: (body.order_ids || []).length };
  }
  if (pathname === '/dispatch/optimize' && method === 'POST') {
    const stops = state.orders.filter((o) => o.vehicle_id === Number(body.vehicle_id) && ['assigned', 'out_for_delivery'].includes(o.status));
    stops.forEach((s, i) => {
      s.route_sequence = i + 1;
    });
    return {
      vehicle_id: Number(body.vehicle_id),
      total_distance_km: Number((stops.length * 4.8).toFixed(1)),
      duration_text: `ประมาณ ${Math.max(10, stops.length * 14)} นาที`,
      google_maps_nav_url: stops.length > 0 ? `https://www.google.com/maps/dir/?api=1&destination=${stops[0].receiver_lat},${stops[0].receiver_lng}` : '',
      ordered_stops: stops,
    };
  }
  if (pathname === '/dispatch/simulate-step' && method === 'POST') {
    state.vehicles.forEach((v) => {
      if (v.status === 'on_route') {
        v.current_lat += (Math.random() - 0.45) * 0.003;
        v.current_lng += (Math.random() - 0.45) * 0.003;
      }
    });
    return { moved: state.vehicles.length };
  }

  // Warehouse
  if (pathname === '/warehouse/summary') {
    const byZoneMap = {};
    state.orders.filter((o) => ['created', 'in_warehouse', 'sorted', 'assigned'].includes(o.status)).forEach((o) => {
      byZoneMap[o.zone_code] = (byZoneMap[o.zone_code] || 0) + 1;
    });
    return {
      by_status: [],
      by_zone: Object.entries(byZoneMap).map(([zone_code, count]) => ({ zone_code, count })),
      recent_scans: [],
    };
  }
  if (pathname === '/warehouse/scan' && method === 'POST') {
    const code = String(body.tracking_number || '').toUpperCase();
    const o = state.orders.find((x) => x.tracking_number.toUpperCase() === code);
    if (!o) throw new Error(`ไม่พบพัสดุหมายเลข ${code}`);
    if (body.expected_zone && body.expected_zone !== 'all' && body.expected_zone !== o.zone_code) {
      throw new Error(`ห้ามขึ้นรถผิดสาย! พัสดุ ${o.tracking_number} เป็นโซน ${o.zone_code} (ไม่ใช่ ${body.expected_zone})`);
    }
    o.status = body.action === 'check_in' ? 'in_warehouse' : body.action === 'sort' ? 'sorted' : 'out_for_delivery';
    return { success: true, new_status: o.status, tracking_number: o.tracking_number, zone_code: o.zone_code };
  }

  // Driver
  if (pathname === '/driver/jobs') {
    return { jobs: state.orders.filter((o) => o.driver_id === 2 || o.status === 'out_for_delivery') };
  }
  if (pathname === '/driver/location' && method === 'POST') {
    state.vehicles[0].current_lat = body.lat;
    state.vehicles[0].current_lng = body.lng;
    return { updated: true, lat: body.lat, lng: body.lng, speed_kmh: body.speed_kmh || 0 };
  }
  if (pathname === '/driver/epod' && method === 'POST') {
    const o = state.orders.find((x) => x.id === Number(body.order_id));
    if (o) o.status = body.type;
    return { success: true };
  }

  // Finance & KPI
  if (pathname === '/finance/kpi') {
    const delivered = state.orders.filter((o) => o.status === 'delivered').length;
    const failed = state.orders.filter((o) => o.status === 'failed').length;
    const inTransit = state.orders.filter((o) => ['assigned', 'out_for_delivery'].includes(o.status)).length;
    const revenue = state.orders.reduce((s, o) => s + Number(o.shipping_fee || 0), 0);
    return {
      kpi: {
        total_orders: state.orders.length,
        delivered_count: delivered,
        failed_count: failed,
        in_transit_count: inTransit,
        total_revenue: revenue,
        total_cod: state.codSettlements.reduce((s, c) => s + c.amount, 0),
        on_time_delivery_rate: delivered + failed > 0 ? Math.round((delivered / (delivered + failed)) * 100) : 100,
      },
      vehicle_performance: [],
    };
  }
  if (pathname === '/finance/cod') {
    return {
      settlements: state.codSettlements,
      summary: {
        pending_settlement: state.codSettlements.filter((c) => c.status === 'collected').reduce((s, c) => s + c.amount, 0),
        settled_total: state.codSettlements.filter((c) => c.status === 'settled_to_merchant').reduce((s, c) => s + c.amount, 0),
      },
    };
  }
  if (pathname.startsWith('/finance/cod/') && pathname.endsWith('/settle')) {
    const id = Number(pathname.split('/')[3]);
    const row = state.codSettlements.find((c) => c.id === id);
    if (row) row.status = 'settled_to_merchant';
    return { success: true };
  }
  if (pathname === '/finance/billing') {
    const map = {};
    state.orders.forEach((o) => {
      if (!map[o.sender_name]) {
        map[o.sender_name] = { sender_name: o.sender_name, total_orders: 0, total_weight_kg: 0, total_shipping_fee: 0, total_cod_delivered: 0 };
      }
      map[o.sender_name].total_orders += 1;
      map[o.sender_name].total_weight_kg += Number(o.weight_kg || 0);
      map[o.sender_name].total_shipping_fee += Number(o.shipping_fee || 0);
      if (o.status === 'delivered') map[o.sender_name].total_cod_delivered += Number(o.cod_amount || 0);
    });
    return { invoices: Object.values(map) };
  }
  if (pathname === '/finance/notifications') {
    return { notifications: state.notifications };
  }

  // Users RBAC
  if (pathname === '/users' && method === 'GET') {
    const role = params.get('role') || 'all';
    return { users: state.users.filter((u) => role === 'all' || u.role === role) };
  }
  if (pathname === '/users' && method === 'POST') {
    const created = { id: state.users.length + 1, ...body, is_active: 1 };
    state.users.push(created);
    return { user: created };
  }
  if (pathname.startsWith('/users/') && method === 'PATCH') {
    const id = Number(pathname.split('/')[2]);
    const u = state.users.find((x) => x.id === id);
    if (u) Object.assign(u, body);
    return { user: u };
  }

  return {};
}
