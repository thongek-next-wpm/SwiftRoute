import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DB_PATH = path.resolve(__dirname, '../../swiftroute.db');

export function createDatabase(dbPath = DEFAULT_DB_PATH) {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'driver', 'warehouse', 'customer')),
      phone TEXT DEFAULT '',
      email TEXT DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plate_number TEXT UNIQUE NOT NULL,
      vehicle_type TEXT NOT NULL,
      max_weight_kg REAL NOT NULL,
      zone_code TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'on_route', 'maintenance')),
      current_lat REAL NOT NULL DEFAULT 13.7563,
      current_lng REAL NOT NULL DEFAULT 100.5018,
      tax_due_date TEXT NOT NULL,
      maintenance_due_date TEXT NOT NULL,
      driver_id INTEGER REFERENCES users(id),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tracking_number TEXT UNIQUE NOT NULL,
      customer_id INTEGER REFERENCES users(id),
      sender_name TEXT NOT NULL,
      sender_phone TEXT NOT NULL,
      sender_address TEXT NOT NULL,
      receiver_name TEXT NOT NULL,
      receiver_phone TEXT NOT NULL,
      receiver_address TEXT NOT NULL,
      receiver_lat REAL NOT NULL DEFAULT 13.7563,
      receiver_lng REAL NOT NULL DEFAULT 100.5018,
      zone_code TEXT NOT NULL DEFAULT 'BKK-C',
      weight_kg REAL NOT NULL DEFAULT 1.0,
      volume_cm3 REAL NOT NULL DEFAULT 2000,
      cod_amount REAL NOT NULL DEFAULT 0,
      shipping_fee REAL NOT NULL DEFAULT 45,
      status TEXT NOT NULL DEFAULT 'created' CHECK (
        status IN ('created', 'in_warehouse', 'sorted', 'assigned', 'out_for_delivery', 'delivered', 'failed')
      ),
      vehicle_id INTEGER REFERENCES vehicles(id),
      driver_id INTEGER REFERENCES users(id),
      route_sequence INTEGER,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tracking_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      location TEXT NOT NULL,
      description TEXT NOT NULL,
      actor_name TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS epods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      driver_id INTEGER NOT NULL REFERENCES users(id),
      type TEXT NOT NULL CHECK (type IN ('delivered', 'failed')),
      photo_data TEXT DEFAULT '',
      signature_data TEXT DEFAULT '',
      failure_reason TEXT DEFAULT '',
      gps_lat REAL,
      gps_lng REAL,
      captured_at TEXT NOT NULL,
      synced_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS cod_settlements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER UNIQUE NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      driver_id INTEGER NOT NULL REFERENCES users(id),
      amount REAL NOT NULL,
      payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'transfer')),
      status TEXT NOT NULL DEFAULT 'collected' CHECK (status IN ('collected', 'settled_to_merchant')),
      collected_at TEXT DEFAULT (datetime('now')),
      settled_at TEXT
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      channel TEXT NOT NULL CHECK (channel IN ('LINE_OA', 'SMS', 'PUSH')),
      recipient TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'sent',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS api_keys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      key_prefix TEXT NOT NULL,
      key_hash TEXT UNIQUE NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS webhooks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      target_url TEXT NOT NULL,
      secret TEXT NOT NULL,
      events TEXT NOT NULL DEFAULT 'order.created,order.out_for_delivery,order.delivered,order.failed',
      is_active INTEGER NOT NULL DEFAULT 1,
      last_status TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  // Safe migration for existing SQLite databases created before is_active was added
  const userCols = db.prepare('PRAGMA table_info(users)').all();
  if (!userCols.some((c) => c.name === 'is_active')) {
    db.exec('ALTER TABLE users ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1;');
  }

  seedInitialData(db);
  return db;
}

function seedInitialData(db) {
  const userCountRow = db.prepare('SELECT COUNT(*) as cnt FROM users').get();
  if (userCountRow.cnt > 0) return;

  const passwordHash = bcrypt.hashSync('password123', 10);

  const insertUser = db.prepare(
    `INSERT INTO users (username, password_hash, full_name, role, phone, email) VALUES (?, ?, ?, ?, ?, ?)`
  );

  insertUser.run('admin', passwordHash, 'สมชาย ใจดี (Dispatcher)', 'admin', '081-111-0001', 'admin@swiftroute.th');
  const driver1Id = Number(
    insertUser.run('driver1', passwordHash, 'วิชัย ขับไว', 'driver', '081-222-0001', 'vichai@swiftroute.th')
      .lastInsertRowid
  );
  const driver2Id = Number(
    insertUser.run('driver2', passwordHash, 'สมศักดิ์ ตรงเวลา', 'driver', '081-222-0002', 'somsak@swiftroute.th')
      .lastInsertRowid
  );
  insertUser.run('warehouse1', passwordHash, 'นภา คลังสินค้า', 'warehouse', '081-333-0001', 'napa@swiftroute.th');
  const customerId = Number(
    insertUser.run('customer1', passwordHash, 'บริษัท สยามอีคอมเมิร์ซ จำกัด', 'customer', '081-444-0001', 'orders@siamshop.th')
      .lastInsertRowid
  );

  const insertVehicle = db.prepare(`
    INSERT INTO vehicles (plate_number, vehicle_type, max_weight_kg, zone_code, status, current_lat, current_lng, tax_due_date, maintenance_due_date, driver_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const v1 = Number(
    insertVehicle.run('1กข-4589 กทม', 'รถกระบะตู้ทึบ (4-Wheel Box)', 1200, 'BKK-C', 'on_route', 13.7468, 100.5349, '2026-12-25', '2026-12-18', driver1Id)
      .lastInsertRowid
  );
  const v2 = Number(
    insertVehicle.run('2ฒณ-8812 กทม', 'รถตู้ทึบ (Van)', 800, 'BKK-E', 'on_route', 13.6712, 100.6085, '2027-03-15', '2027-01-10', driver2Id)
      .lastInsertRowid
  );
  insertVehicle.run('70-3321 ชลบุรี', 'รถบรรทุก 6 ล้อ (6-Wheel)', 4500, 'CHONBURI', 'available', 13.7563, 100.5018, '2027-05-01', '2026-12-20', null);

  const insertOrder = db.prepare(`
    INSERT INTO orders (
      tracking_number, customer_id, sender_name, sender_phone, sender_address,
      receiver_name, receiver_phone, receiver_address, receiver_lat, receiver_lng,
      zone_code, weight_kg, volume_cm3, cod_amount, shipping_fee, status,
      vehicle_id, driver_id, route_sequence
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertEvent = db.prepare(`
    INSERT INTO tracking_events (order_id, status, location, description, actor_name) VALUES (?, ?, ?, ?, ?)
  `);

  const insertNotif = db.prepare(`
    INSERT INTO notifications (order_id, channel, recipient, message) VALUES (?, ?, ?, ?)
  `);

  const o1 = Number(
    insertOrder.run(
      'SR-20261211-1001',
      customerId,
      'บริษัท สยามอีคอมเมิร์ซ จำกัด',
      '081-444-0001',
      '99 ถ.สีลม เขตบางรัก กทม.',
      'คุณมานี รักเรียน',
      '089-111-2233',
      '45/2 ซ.สุขุมวิท 21 (อโศก) แขวงคลองเตยเหนือ เขตวัฒนา กทม.',
      13.7385,
      100.5614,
      'BKK-C',
      3.5,
      12000,
      1250,
      106,
      'out_for_delivery',
      v1,
      driver1Id,
      1
    ).lastInsertRowid
  );
  insertEvent.run(o1, 'created', 'ระบบออนไลน์', 'สร้างรายการส่งพัสดุเรียบร้อย', 'บริษัท สยามอีคอมเมิร์ซ จำกัด');
  insertEvent.run(o1, 'in_warehouse', 'ศูนย์คัดแยกกลาง กทม.', 'สแกนรับพัสดุเข้าคลังสินค้า', 'นภา คลังสินค้า');
  insertEvent.run(o1, 'out_for_delivery', 'เขตวัฒนา กทม.', 'พนักงานขับรถกำลังนำส่งพัสดุ (สาย BKK-C)', 'วิชัย ขับไว');
  insertNotif.run(o1, 'LINE_OA', '089-111-2233', 'พัสดุ SR-20261211-1001 กำลังนำส่งถึงคุณภายในวันนี้ (ยอด COD 1,250 บาท)');

  const o2 = Number(
    insertOrder.run(
      'SR-20261211-1002',
      customerId,
      'บริษัท สยามอีคอมเมิร์ซ จำกัด',
      '081-444-0001',
      '99 ถ.สีลม เขตบางรัก กทม.',
      'คุณปิติ พาณิชย์',
      '089-222-3344',
      '128 ถ.พระราม 4 แขวงปทุมวัน เขตปทุมวัน กทม.',
      13.7327,
      100.5305,
      'BKK-C',
      2.0,
      8000,
      0,
      57,
      'out_for_delivery',
      v1,
      driver1Id,
      2
    ).lastInsertRowid
  );
  insertEvent.run(o2, 'created', 'ระบบออนไลน์', 'สร้างรายการส่งพัสดุเรียบร้อย', 'บริษัท สยามอีคอมเมิร์ซ จำกัด');
  insertEvent.run(o2, 'out_for_delivery', 'เขตปทุมวัน กทม.', 'ขึ้นรถสาย BKK-C เพื่อจัดส่ง', 'วิชัย ขับไว');

  const o3 = Number(
    insertOrder.run(
      'SR-20261211-1003',
      customerId,
      'ร้านค้าปลีกไทยเจริญ',
      '086-555-7788',
      '12 ถ.ลาดพร้าว กทม.',
      'คุณวีระ ชัยชนะ',
      '087-999-1122',
      '500 ถ.บางนา-ตราด แขวงบางนา เขตบางนา กทม.',
      13.6682,
      100.6347,
      'BKK-E',
      12.5,
      35000,
      3400,
      291,
      'sorted',
      null,
      null,
      null
    ).lastInsertRowid
  );
  insertEvent.run(o3, 'created', 'ระบบออนไลน์', 'สร้างรายการส่งพัสดุเรียบร้อย', 'ร้านค้าปลีกไทยเจริญ');
  insertEvent.run(o3, 'in_warehouse', 'ศูนย์คัดแยกกลาง กทม.', 'รับสินค้าเข้าคลัง', 'นภา คลังสินค้า');
  insertEvent.run(o3, 'sorted', 'โซนคัดแยก BKK-E', 'คัดแยกเข้าช่องสายรถ BKK-E แล้ว', 'นภา คลังสินค้า');

  const o4 = Number(
    insertOrder.run(
      'SR-20261211-1004',
      customerId,
      'บริษัท สยามอีคอมเมิร์ซ จำกัด',
      '081-444-0001',
      '99 ถ.สีลม เขตบางรัก กทม.',
      'คุณสุดา งามดี',
      '085-444-9900',
      '88/9 ถ.รัตนาธิเบศร์ อ.เมือง จ.นนทบุรี',
      13.8591,
      100.5217,
      'NONTHABURI',
      5.0,
      15000,
      890,
      143,
      'created',
      null,
      null,
      null
    ).lastInsertRowid
  );
  insertEvent.run(o4, 'created', 'ระบบออนไลน์', 'สร้างรายการส่งพัสดุเรียบร้อย รอรับเข้าคลัง', 'บริษัท สยามอีคอมเมิร์ซ จำกัด');

  const o5 = Number(
    insertOrder.run(
      'SR-20261210-0998',
      customerId,
      'บริษัท สยามอีคอมเมิร์ซ จำกัด',
      '081-444-0001',
      '99 ถ.สีลม เขตบางรัก กทม.',
      'คุณกิตติ สุขสันต์',
      '081-777-8899',
      '222 ถ.ศรีนครินทร์ เขตประเวศ กทม.',
      13.6924,
      100.6481,
      'BKK-E',
      4.0,
      10000,
      2500,
      147,
      'delivered',
      v2,
      driver2Id,
      1
    ).lastInsertRowid
  );
  insertEvent.run(o5, 'created', 'ระบบออนไลน์', 'สร้างรายการส่งพัสดุเรียบร้อย', 'บริษัท สยามอีคอมเมิร์ซ จำกัด');
  insertEvent.run(o5, 'out_for_delivery', 'เขตประเวศ กทม.', 'พนักงานขับรถกำลังนำส่ง', 'สมศักดิ์ ตรงเวลา');
  insertEvent.run(o5, 'delivered', '13.6924, 100.6481', 'ส่งมอบสำเร็จ พร้อมบันทึกหลักฐาน e-POD', 'สมศักดิ์ ตรงเวลา');

  db.prepare(`
    INSERT INTO epods (order_id, driver_id, type, photo_data, signature_data, gps_lat, gps_lng, captured_at)
    VALUES (?, ?, 'delivered', '', '', 13.6924, 100.6481, datetime('now', '-2 hours'))
  `).run(o5, driver2Id);

  db.prepare(`
    INSERT INTO cod_settlements (order_id, driver_id, amount, payment_method, status)
    VALUES (?, ?, 2500, 'transfer', 'collected')
  `).run(o5, driver2Id);
}
