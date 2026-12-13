import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase } from '../src/db/database.js';
import { createApp } from '../src/app.js';

let server;
let baseUrl;
let adminToken;
let driverToken;
let warehouseToken;

before(async () => {
  const db = createDatabase(':memory:');
  const { app } = createApp(db);
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });

  const login = async (username) => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password: 'password123' }),
    });
    const data = await res.json();
    return data.token;
  };

  adminToken = await login('admin');
  driverToken = await login('driver1');
  warehouseToken = await login('warehouse1');
});

after(async () => {
  await new Promise((resolve) => server.close(() => resolve()));
});

describe('SwiftRoute Backend API (JS)', () => {
  it('returns health check', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.status, 'ok');
  });

  it('enforces RBAC (driver cannot access admin KPI)', async () => {
    const res = await fetch(`${baseUrl}/api/finance/kpi`, {
      headers: { Authorization: `Bearer ${driverToken}` },
    });
    assert.equal(res.status, 403);
  });

  it('creates an order, calculates fee, and tracks publicly without login', async () => {
    const createRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        sender_name: 'ร้านทดสอบ',
        sender_phone: '0810001111',
        sender_address: 'สีลม กทม.',
        receiver_name: 'คุณสมหวัง',
        receiver_phone: '0890002222',
        receiver_address: 'บางนา กทม.',
        zone_code: 'BKK-E',
        weight_kg: 3,
        cod_amount: 1000,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.ok(created.order.tracking_number.startsWith('SR-'));
    assert.ok(created.fee_breakdown.totalFee > 0);

    const trackRes = await fetch(`${baseUrl}/api/orders/track/${created.order.tracking_number}`);
    assert.equal(trackRes.status, 200);
    const trackData = await trackRes.json();
    assert.equal(trackData.order.tracking_number, created.order.tracking_number);
    assert.ok(trackData.timeline.length >= 1);
  });

  it('scans parcel in warehouse and prevents wrong-zone truck loading', async () => {
    const scanOk = await fetch(`${baseUrl}/api/warehouse/scan`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${warehouseToken}`,
      },
      body: JSON.stringify({ tracking_number: 'SR-20261211-1003', action: 'sort', expected_zone: 'BKK-E' }),
    });
    assert.equal(scanOk.status, 200);

    const scanMismatch = await fetch(`${baseUrl}/api/warehouse/scan`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${warehouseToken}`,
      },
      body: JSON.stringify({ tracking_number: 'SR-20261211-1003', action: 'load', expected_zone: 'BKK-C' }),
    });
    assert.equal(scanMismatch.status, 409);
  });

  it('optimizes route and records driver e-POD + COD', async () => {
    const optRes = await fetch(`${baseUrl}/api/dispatch/optimize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ vehicle_id: 1 }),
    });
    assert.equal(optRes.status, 200);
    const optData = await optRes.json();
    assert.ok(optData.ordered_stops.length >= 2);

    const epodRes = await fetch(`${baseUrl}/api/driver/epod`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${driverToken}`,
      },
      body: JSON.stringify({
        order_id: 1,
        type: 'delivered',
        gps_lat: 13.7385,
        gps_lng: 100.5614,
        payment_method: 'cash',
      }),
    });
    assert.equal(epodRes.status, 201);
  });

  it('allows admin to create, update role, suspend user, and blocks suspended login', async () => {
    // Non-admin blocked
    const forbidden = await fetch(`${baseUrl}/api/users`, {
      headers: { Authorization: `Bearer ${driverToken}` },
    });
    assert.equal(forbidden.status, 403);

    // Admin creates new driver
    const createRes = await fetch(`${baseUrl}/api/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        username: 'driver_new',
        password: 'password123',
        full_name: 'สมปอง ส่งไว',
        role: 'driver',
        phone: '089-555-6677',
      }),
    });
    assert.equal(createRes.status, 201);
    const { user: created } = await createRes.json();
    assert.equal(created.username, 'driver_new');
    assert.equal(created.is_active, 1);

    // Admin updates role and suspends user
    const patchRes = await fetch(`${baseUrl}/api/users/${created.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ role: 'warehouse', is_active: 0 }),
    });
    assert.equal(patchRes.status, 200);
    const { user: updated } = await patchRes.json();
    assert.equal(updated.role, 'warehouse');
    assert.equal(updated.is_active, 0);

    // Suspended user cannot log in
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'driver_new', password: 'password123' }),
    });
    assert.equal(loginRes.status, 403);
  });

  it('supports Open API keys, webhooks, LINE webhook, and e-POD media storage (#7, #9, #13)', async () => {
    // Create API Key
    const keyRes = await fetch(`${baseUrl}/api/integrations/api-keys`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ name: 'Test ERP Client' }),
    });
    assert.equal(keyRes.status, 201);
    const { plain_key } = await keyRes.json();
    assert.ok(plain_key.startsWith('sr_live_'));

    // External Open API creates order via X-API-Key
    const extRes = await fetch(`${baseUrl}/api/v1/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': plain_key },
      body: JSON.stringify({
        receiver_name: 'ลูกค้า ERP',
        receiver_address: '99 ถ.สุขุมวิท กทม.',
        zone_code: 'BKK-C',
        weight_kg: 2,
      }),
    });
    assert.equal(extRes.status, 201);
    const { order: extOrder } = await extRes.json();
    assert.ok(extOrder.tracking_number.startsWith('SR-'));

    // LINE OA inbound webhook tracking lookup (#7)
    const lineRes = await fetch(`${baseUrl}/api/integrations/webhooks/line`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ events: [{ message: { text: extOrder.tracking_number } }] }),
    });
    assert.equal(lineRes.status, 200);
    const lineData = await lineRes.json();
    assert.equal(lineData.replies.length, 1);

    // Integration status endpoint (#7, #9, #11, #12)
    const statusRes = await fetch(`${baseUrl}/api/integrations/status`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(statusRes.status, 200);
    const statusData = await statusRes.json();
    assert.equal(statusData.database.postgis_schema_ready, true);
  });

  it('supports Google Maps config, geocoding, distance matrix, directions, and test endpoints (#12)', async () => {
    const cfgRes = await fetch(`${baseUrl}/api/maps/config`);
    assert.equal(cfgRes.status, 200);
    const cfg = await cfgRes.json();
    assert.equal(typeof cfg.configured, 'boolean');
    assert.ok(cfg.default_center.lat && cfg.default_center.lng);

    const geoRes = await fetch(`${baseUrl}/api/maps/geocode`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ address: '88 ถ.บางนา-ตราด กรุงเทพฯ', zone_code: 'BKK-E' }),
    });
    assert.equal(geoRes.status, 200);
    const geo = await geoRes.json();
    assert.equal(typeof geo.lat, 'number');
    assert.equal(typeof geo.lng, 'number');

    const distRes = await fetch(`${baseUrl}/api/maps/distance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        origin: { lat: 13.7563, lng: 100.5018 },
        destination: { lat: geo.lat, lng: geo.lng },
      }),
    });
    assert.equal(distRes.status, 200);
    const dist = await distRes.json();
    assert.ok(dist.distance_km >= 0);
    assert.ok(dist.duration_min >= 0);

    const dirRes = await fetch(`${baseUrl}/api/maps/directions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ vehicle_id: 1 }),
    });
    assert.equal(dirRes.status, 200);
    const dir = await dirRes.json();
    assert.equal(dir.vehicle_id, 1);
    assert.ok(typeof dir.totalDistanceKm === 'number');

    const testRes = await fetch(`${baseUrl}/api/maps/test`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(testRes.status, 200);
    const testData = await testRes.json();
    assert.ok(testData.status);
  });
});
