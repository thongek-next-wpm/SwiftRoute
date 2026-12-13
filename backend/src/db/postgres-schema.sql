-- SwiftRoute Logistics Management System — PostgreSQL + PostGIS Production Schema (#11)
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'driver', 'warehouse', 'customer')),
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vehicles (
  id SERIAL PRIMARY KEY,
  plate_number TEXT UNIQUE NOT NULL,
  vehicle_type TEXT NOT NULL,
  max_weight_kg DOUBLE PRECISION NOT NULL,
  zone_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'on_route', 'maintenance')),
  current_lat DOUBLE PRECISION NOT NULL DEFAULT 13.7563,
  current_lng DOUBLE PRECISION NOT NULL DEFAULT 100.5018,
  current_location GEOGRAPHY(Point, 4326) GENERATED ALWAYS AS (
    ST_SetSRID(ST_MakePoint(current_lng, current_lat), 4326)::geography
  ) STORED,
  tax_due_date DATE NOT NULL,
  maintenance_due_date DATE NOT NULL,
  driver_id INTEGER REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vehicles_location ON vehicles USING GIST (current_location);

CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  tracking_number TEXT UNIQUE NOT NULL,
  customer_id INTEGER REFERENCES users(id),
  sender_name TEXT NOT NULL,
  sender_phone TEXT NOT NULL,
  sender_address TEXT NOT NULL,
  receiver_name TEXT NOT NULL,
  receiver_phone TEXT NOT NULL,
  receiver_address TEXT NOT NULL,
  receiver_lat DOUBLE PRECISION NOT NULL DEFAULT 13.7563,
  receiver_lng DOUBLE PRECISION NOT NULL DEFAULT 100.5018,
  receiver_location GEOGRAPHY(Point, 4326) GENERATED ALWAYS AS (
    ST_SetSRID(ST_MakePoint(receiver_lng, receiver_lat), 4326)::geography
  ) STORED,
  zone_code TEXT NOT NULL DEFAULT 'BKK-C',
  weight_kg DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  volume_cm3 DOUBLE PRECISION NOT NULL DEFAULT 2000,
  cod_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
  shipping_fee DOUBLE PRECISION NOT NULL DEFAULT 45,
  status TEXT NOT NULL DEFAULT 'created' CHECK (
    status IN ('created', 'in_warehouse', 'sorted', 'assigned', 'out_for_delivery', 'delivered', 'failed')
  ),
  vehicle_id INTEGER REFERENCES vehicles(id),
  driver_id INTEGER REFERENCES users(id),
  route_sequence INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_receiver_location ON orders USING GIST (receiver_location);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status);
CREATE INDEX IF NOT EXISTS idx_orders_zone_code ON orders (zone_code);

CREATE TABLE IF NOT EXISTS tracking_events (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  location TEXT NOT NULL,
  description TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS epods (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  driver_id INTEGER NOT NULL REFERENCES users(id),
  type TEXT NOT NULL CHECK (type IN ('delivered', 'failed')),
  photo_data TEXT DEFAULT '',
  signature_data TEXT DEFAULT '',
  failure_reason TEXT DEFAULT '',
  gps_lat DOUBLE PRECISION,
  gps_lng DOUBLE PRECISION,
  gps_location GEOGRAPHY(Point, 4326) GENERATED ALWAYS AS (
    CASE WHEN gps_lat IS NOT NULL AND gps_lng IS NOT NULL
      THEN ST_SetSRID(ST_MakePoint(gps_lng, gps_lat), 4326)::geography
      ELSE NULL
    END
  ) STORED,
  captured_at TIMESTAMPTZ NOT NULL,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cod_settlements (
  id SERIAL PRIMARY KEY,
  order_id INTEGER UNIQUE NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  driver_id INTEGER NOT NULL REFERENCES users(id),
  amount DOUBLE PRECISION NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'transfer')),
  status TEXT NOT NULL DEFAULT 'collected' CHECK (status IN ('collected', 'settled_to_merchant')),
  collected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  settled_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('LINE_OA', 'SMS', 'PUSH')),
  recipient TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS api_keys (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  key_prefix TEXT NOT NULL,
  key_hash TEXT UNIQUE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS webhooks (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  target_url TEXT NOT NULL,
  secret TEXT NOT NULL,
  events TEXT NOT NULL DEFAULT 'order.created,order.out_for_delivery,order.delivered,order.failed',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_status TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
