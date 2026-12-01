CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  CREATE TYPE user_role AS ENUM ('customer', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE enquiry_status AS ENUM ('new', 'contacted', 'done');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  phone text NOT NULL DEFAULT '',
  password_hash text NOT NULL,
  role user_role NOT NULL DEFAULT 'customer',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS products (
  id text PRIMARY KEY,
  name text NOT NULL,
  category_index integer NOT NULL CHECK (category_index BETWEEN 5 AND 11),
  art_key text NOT NULL,
  description text NOT NULL DEFAULT '',
  image_url text NOT NULL DEFAULT '',
  price integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE products ADD COLUMN IF NOT EXISTS price integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS services (
  id integer PRIMARY KEY CHECK (id BETWEEN 1 AND 5),
  title text NOT NULL,
  subtitle text NOT NULL,
  description text NOT NULL
);

CREATE TABLE IF NOT EXISTS enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  name text NOT NULL,
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  topic text NOT NULL,
  message text NOT NULL,
  status enquiry_status NOT NULL DEFAULT 'new',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS saved_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id text NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS site_settings (
  id integer PRIMARY KEY CHECK (id = 1),
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  hours text NOT NULL DEFAULT '',
  maps_query text NOT NULL DEFAULT 'Mukuru, Rango, Huye District, Rwanda',
  card_images jsonb NOT NULL DEFAULT '["","",""]'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_enquiries_user ON enquiries(user_id);
CREATE INDEX IF NOT EXISTS idx_enquiries_status ON enquiries(status);
CREATE INDEX IF NOT EXISTS idx_saved_user ON saved_items(user_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_index);

INSERT INTO services (id, title, subtitle, description) VALUES
  (1, 'Irembo Services', 'Government e-services', 'Apply, pay and print Irembo documents here, without the queue.'),
  (2, 'RRA Declaration & Payment', 'Tax services', 'We help you file RRA declarations and pay correctly and on time.'),
  (3, 'RDB Services', 'Business registration', 'Register your business and handle other RDB services.'),
  (4, 'RURA Authorisation', 'Motorcycle & more', 'Motorcycle authorisation and other RURA services.'),
  (5, 'Bank Agency', 'BK · BPR · Equity · I&M', 'Deposits, withdrawals and transfers through our partner bank agencies.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO products (id, name, category_index, art_key, description) VALUES
  ('p1', 'Phones', 5, 'phone', 'Telephones for calls, messaging and everyday apps.'),
  ('p2', 'Phone chargers', 5, 'charger', 'Chargers for common phone types.'),
  ('p3', 'Charging cables', 5, 'cable', 'Cables to charge and connect your phone.'),
  ('p4', 'Earphones', 5, 'buds', 'Earphones for music, calls and radio.'),
  ('p5', 'Phone covers', 5, 'cover', 'Covers to protect your phone.'),
  ('p6', 'Home radios', 6, 'radio', 'Radios for the home and the shop.'),
  ('p7', 'Portable radios', 6, 'radio', 'Portable radios for the field and on the move.'),
  ('p8', 'TV remote controls', 7, 'remote', 'Remote controls for televisions.'),
  ('p9', 'Decoder remote controls', 7, 'remote', 'Replacements for lost decoder remotes.'),
  ('p10', 'Solar LED home lights', 8, 'solar', 'Solar LED lighting for the home.'),
  ('p11', 'Solar LED shop lights', 8, 'solar', 'Lighting that keeps working through power cuts.'),
  ('p12', 'Rechargeable torches', 9, 'torch', 'Bright torches you can recharge.'),
  ('p13', 'Battery torches', 9, 'torch', 'Torches that run on batteries.'),
  ('p14', 'Laronges', 9, 'lantern', 'Laronges for every night.'),
  ('p15', 'Multi sockets', 10, 'socket', 'Safe power for several devices at once.'),
  ('p16', 'Extension leads', 10, 'socket', 'Extension leads to reach where you need power.'),
  ('p17', 'Compact power banks', 11, 'pbank', 'Small power banks to keep a phone charged on the move.'),
  ('p18', 'High-capacity power banks', 11, 'pbank', 'Larger power banks for longer days away from a socket.')
ON CONFLICT (id) DO NOTHING;

UPDATE products SET price = CASE id
  WHEN 'p1' THEN 85000 WHEN 'p2' THEN 12000 WHEN 'p3' THEN 8000 WHEN 'p4' THEN 18000 WHEN 'p5' THEN 6500
  WHEN 'p6' THEN 45000 WHEN 'p7' THEN 32000 WHEN 'p8' THEN 9000 WHEN 'p9' THEN 9000
  WHEN 'p10' THEN 55000 WHEN 'p11' THEN 75000 WHEN 'p12' THEN 28000 WHEN 'p13' THEN 18000 WHEN 'p14' THEN 24000
  WHEN 'p15' THEN 15000 WHEN 'p16' THEN 12000 WHEN 'p17' THEN 29000 WHEN 'p18' THEN 48000
  ELSE price END;

INSERT INTO site_settings (id, phone, email, hours, maps_query, card_images) VALUES
  (1, '', '', '', 'Mukuru, Rango, Huye District, Rwanda', '["","",""]'::jsonb)
ON CONFLICT (id) DO NOTHING;
