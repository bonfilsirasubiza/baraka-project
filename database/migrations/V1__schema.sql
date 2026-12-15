CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE roles(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, code text NOT NULL UNIQUE, name text NOT NULL, system boolean NOT NULL DEFAULT false);
CREATE TABLE permissions(code text PRIMARY KEY, description text NOT NULL);
CREATE TABLE role_permissions(role_id bigint REFERENCES roles ON DELETE CASCADE, permission text REFERENCES permissions ON DELETE CASCADE, PRIMARY KEY(role_id,permission));
CREATE TABLE users(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, email text NOT NULL, password_hash text NOT NULL, full_name text NOT NULL,
  phone text CHECK (phone IS NULL OR phone ~ '^\+2507[0-9]{8}$'), status text NOT NULL DEFAULT 'ACTIVE' CHECK(status IN('ACTIVE','SUSPENDED','DEACTIVATED')),
  email_verified boolean NOT NULL DEFAULT false, failed_logins int NOT NULL DEFAULT 0, locked_until timestamptz, token_version int NOT NULL DEFAULT 0,
  marketing_consent boolean NOT NULL DEFAULT false, demo boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX users_email_uq ON users(lower(email));
CREATE TABLE user_roles(user_id bigint REFERENCES users ON DELETE CASCADE, role_id bigint REFERENCES roles ON DELETE CASCADE, PRIMARY KEY(user_id,role_id));
CREATE TABLE refresh_tokens(token_hash text PRIMARY KEY, user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE, family uuid NOT NULL, expires_at timestamptz NOT NULL, used_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE user_tokens(token_hash text PRIMARY KEY, user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE, purpose text NOT NULL CHECK(purpose IN('VERIFY','RESET')), expires_at timestamptz NOT NULL, used_at timestamptz);
CREATE TABLE customer_profiles(user_id bigint PRIMARY KEY REFERENCES users ON DELETE CASCADE, district text, sector text, address text, loyalty_points int NOT NULL DEFAULT 0 CHECK(loyalty_points>=0), segment text, notes text);

CREATE TABLE categories(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL, slug text NOT NULL UNIQUE, parent_id bigint REFERENCES categories, active boolean NOT NULL DEFAULT true, sort_order int NOT NULL DEFAULT 0);
CREATE TABLE brands(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL UNIQUE, active boolean NOT NULL DEFAULT true);
CREATE TABLE suppliers(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL, contact_person text, phone text, email text, address text, active boolean NOT NULL DEFAULT true, demo boolean NOT NULL DEFAULT false);
CREATE TABLE products(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, sku text NOT NULL UNIQUE, barcode text, name text NOT NULL, description text NOT NULL DEFAULT '',
  brand_id bigint REFERENCES brands, category_id bigint NOT NULL REFERENCES categories, supplier_id bigint REFERENCES suppliers,
  price numeric(14,2) NOT NULL CHECK(price>=0), discount_price numeric(14,2) CHECK(discount_price>=0), purchase_cost numeric(14,2) NOT NULL DEFAULT 0 CHECK(purchase_cost>=0),
  condition text NOT NULL DEFAULT 'NEW' CHECK(condition IN('NEW','USED','REFURBISHED')), warranty_months int NOT NULL DEFAULT 0 CHECK(warranty_months>=0),
  min_stock int NOT NULL DEFAULT 3, image_url text, specifications text, featured boolean NOT NULL DEFAULT false, published boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true, demo boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  search tsvector GENERATED ALWAYS AS (to_tsvector('simple', name || ' ' || sku || ' ' || description)) STORED,
  CHECK(discount_price IS NULL OR discount_price < price));
CREATE INDEX products_search_ix ON products USING gin(search);
CREATE INDEX products_name_trgm ON products USING gin(name gin_trgm_ops);
CREATE INDEX products_cat_ix ON products(category_id) WHERE published AND active;
CREATE TABLE product_images(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, product_id bigint NOT NULL REFERENCES products ON DELETE CASCADE, url text NOT NULL, sort_order int NOT NULL DEFAULT 0);

CREATE TABLE warehouses(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL UNIQUE, location text, active boolean NOT NULL DEFAULT true);
CREATE TABLE inventory_balances(product_id bigint REFERENCES products, warehouse_id bigint REFERENCES warehouses, on_hand int NOT NULL DEFAULT 0, reserved int NOT NULL DEFAULT 0,
  avg_cost numeric(14,2) NOT NULL DEFAULT 0, PRIMARY KEY(product_id,warehouse_id), CHECK(on_hand>=0), CHECK(reserved>=0 AND reserved<=on_hand));
CREATE TABLE stock_movements(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, product_id bigint NOT NULL REFERENCES products, warehouse_id bigint NOT NULL REFERENCES warehouses,
  quantity int NOT NULL CHECK(quantity<>0), type text NOT NULL CHECK(type IN('PURCHASE','SALE','RETURN','ADJUSTMENT','DAMAGE','INTERNAL_USE','TRANSFER_IN','TRANSFER_OUT')),
  unit_cost numeric(14,2), supplier_id bigint REFERENCES suppliers, reference text, serial_numbers text, reason text NOT NULL CHECK(length(trim(reason))>0),
  actor_id bigint REFERENCES users, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX stock_movements_ix ON stock_movements(product_id,warehouse_id,created_at);
CREATE TABLE stock_transfers(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, product_id bigint NOT NULL REFERENCES products, from_warehouse bigint NOT NULL REFERENCES warehouses,
  to_warehouse bigint NOT NULL REFERENCES warehouses, quantity int NOT NULL CHECK(quantity>0), status text NOT NULL DEFAULT 'PENDING' CHECK(status IN('PENDING','APPROVED','REJECTED')),
  requested_by bigint REFERENCES users, approved_by bigint REFERENCES users, created_at timestamptz NOT NULL DEFAULT now(), CHECK(from_warehouse<>to_warehouse));
CREATE TABLE purchase_orders(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, supplier_id bigint NOT NULL REFERENCES suppliers, warehouse_id bigint NOT NULL REFERENCES warehouses,
  product_id bigint NOT NULL REFERENCES products, quantity int NOT NULL CHECK(quantity>0), unit_cost numeric(14,2) NOT NULL CHECK(unit_cost>=0), received_qty int NOT NULL DEFAULT 0 CHECK(received_qty<=quantity),
  status text NOT NULL DEFAULT 'ORDERED' CHECK(status IN('ORDERED','PARTIAL','RECEIVED','CANCELLED')), invoice_ref text, paid_amount numeric(14,2) NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE goods_received_notes(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, purchase_order_id bigint NOT NULL REFERENCES purchase_orders, quantity int NOT NULL CHECK(quantity>0), received_by bigint REFERENCES users, received_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE delivery_zones(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL, district text NOT NULL, sector text, fee numeric(14,2) NOT NULL CHECK(fee>=0),
  free_over numeric(14,2), eta_days int NOT NULL DEFAULT 1, cod_allowed boolean NOT NULL DEFAULT true, active boolean NOT NULL DEFAULT true);
CREATE TABLE promotions(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL, code text, kind text NOT NULL CHECK(kind IN('PERCENT','FIXED','BOGO')),
  value numeric(14,2) NOT NULL DEFAULT 0 CHECK(value>=0), scope text NOT NULL DEFAULT 'ALL' CHECK(scope IN('ALL','PRODUCT','CATEGORY','BRAND')), target_id bigint,
  min_order numeric(14,2) NOT NULL DEFAULT 0, max_discount numeric(14,2), usage_limit int, per_customer_limit int, first_order_only boolean NOT NULL DEFAULT false,
  stackable boolean NOT NULL DEFAULT false, priority int NOT NULL DEFAULT 0, starts_at timestamptz NOT NULL DEFAULT now(), ends_at timestamptz, active boolean NOT NULL DEFAULT true,
  CHECK(kind<>'PERCENT' OR value<=100), CHECK(scope='ALL' OR target_id IS NOT NULL));
CREATE UNIQUE INDEX promotions_code_uq ON promotions(upper(code)) WHERE code IS NOT NULL;

CREATE SEQUENCE order_number_seq;
CREATE TABLE orders(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, number text NOT NULL UNIQUE, customer_id bigint REFERENCES users, contact_name text NOT NULL, contact_phone text NOT NULL,
  channel text NOT NULL DEFAULT 'ONLINE' CHECK(channel IN('ONLINE','POS','STAFF')), status text NOT NULL DEFAULT 'PENDING', payment_method text NOT NULL CHECK(payment_method IN('MTN_MOMO','AIRTEL_MONEY','BANK_TRANSFER','CASH','COD','CARD')),
  payment_status text NOT NULL DEFAULT 'UNPAID' CHECK(payment_status IN('UNPAID','PARTIAL','PAID','REFUNDED','PARTIALLY_REFUNDED')),
  subtotal numeric(14,2) NOT NULL, discount numeric(14,2) NOT NULL DEFAULT 0, tax numeric(14,2) NOT NULL DEFAULT 0, delivery_fee numeric(14,2) NOT NULL DEFAULT 0, total numeric(14,2) NOT NULL,
  zone_id bigint REFERENCES delivery_zones, address text, notes text, idempotency_key text UNIQUE, staff_id bigint REFERENCES users, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX orders_customer_ix ON orders(customer_id,created_at DESC);
CREATE INDEX orders_status_ix ON orders(status,created_at);
CREATE TABLE order_items(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, order_id bigint NOT NULL REFERENCES orders, product_id bigint NOT NULL REFERENCES products, name text NOT NULL,
  quantity int NOT NULL CHECK(quantity>0), unit_price numeric(14,2) NOT NULL, discount numeric(14,2) NOT NULL DEFAULT 0, unit_cost numeric(14,2) NOT NULL DEFAULT 0,
  returned_qty int NOT NULL DEFAULT 0 CHECK(returned_qty>=0 AND returned_qty<=quantity));
CREATE INDEX order_items_order_ix ON order_items(order_id);
CREATE TABLE order_status_history(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, order_id bigint NOT NULL REFERENCES orders, from_status text, to_status text NOT NULL, actor_id bigint, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE stock_reservations(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, order_id bigint NOT NULL REFERENCES orders, product_id bigint NOT NULL, warehouse_id bigint NOT NULL, quantity int NOT NULL CHECK(quantity>0),
  status text NOT NULL DEFAULT 'ACTIVE' CHECK(status IN('ACTIVE','CONSUMED','RELEASED')), expires_at timestamptz,
  FOREIGN KEY(product_id,warehouse_id) REFERENCES inventory_balances(product_id,warehouse_id));
CREATE INDEX reservations_ix ON stock_reservations(order_id,status);
CREATE TABLE coupon_redemptions(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, promotion_id bigint NOT NULL REFERENCES promotions, order_id bigint NOT NULL REFERENCES orders, customer_id bigint, amount numeric(14,2) NOT NULL, released boolean NOT NULL DEFAULT false);

CREATE TABLE payments(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, order_id bigint NOT NULL REFERENCES orders, reference text NOT NULL UNIQUE, method text NOT NULL,
  amount numeric(14,2) NOT NULL CHECK(amount>0), status text NOT NULL DEFAULT 'PENDING' CHECK(status IN('PENDING','CONFIRMED','FAILED')), recorded_by bigint REFERENCES users,
  idempotency_key text UNIQUE, created_at timestamptz NOT NULL DEFAULT now(), confirmed_at timestamptz);
CREATE TABLE payment_events(provider text NOT NULL, event_id text NOT NULL, reference text NOT NULL, success boolean NOT NULL, received_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(provider,event_id));
CREATE TABLE refunds(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, order_id bigint NOT NULL REFERENCES orders, amount numeric(14,2) NOT NULL CHECK(amount>0), reason text NOT NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK(status IN('PENDING','APPROVED','REJECTED')), approved_by bigint REFERENCES users, created_at timestamptz NOT NULL DEFAULT now(), approved_at timestamptz);
CREATE SEQUENCE invoice_number_seq;
CREATE TABLE invoices(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, order_id bigint NOT NULL UNIQUE REFERENCES orders, number text NOT NULL UNIQUE, issued_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE deliveries(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, order_id bigint NOT NULL UNIQUE REFERENCES orders, agent_id bigint REFERENCES users,
  status text NOT NULL DEFAULT 'PENDING' CHECK(status IN('PENDING','ASSIGNED','ACCEPTED','COLLECTED','IN_TRANSIT','DELIVERED','FAILED','CANCELLED')),
  otp_code text NOT NULL, attempts int NOT NULL DEFAULT 0, proof_note text, assigned_at timestamptz, delivered_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE delivery_assignments(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, delivery_id bigint NOT NULL REFERENCES deliveries, actor_id bigint, action text NOT NULL, note text, created_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE advertising_campaigns(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL, headline text NOT NULL, message text, image_url text, product_id bigint REFERENCES products,
  placement text NOT NULL CHECK(placement IN('HOME_HERO','HOME_BANNER','CATEGORY','RECOMMENDATION','PROMO_PAGE')), budget numeric(14,2) NOT NULL DEFAULT 0, spend numeric(14,2) NOT NULL DEFAULT 0,
  priority int NOT NULL DEFAULT 0, starts_at timestamptz NOT NULL DEFAULT now(), ends_at timestamptz, status text NOT NULL DEFAULT 'DRAFT' CHECK(status IN('DRAFT','PUBLISHED','PAUSED')));
CREATE TABLE advertisement_events(campaign_id bigint NOT NULL REFERENCES advertising_campaigns, type text NOT NULL CHECK(type IN('IMPRESSION','CLICK')), visitor_hash text NOT NULL,
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'Africa/Kigali')::date, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(campaign_id,type,visitor_hash,day));

CREATE TABLE digital_services(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL UNIQUE, institution text, description text NOT NULL, price numeric(14,2) NOT NULL DEFAULT 0, official_url text, active boolean NOT NULL DEFAULT true);
CREATE TABLE service_requests(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, reference text NOT NULL UNIQUE DEFAULT 'SR-'||upper(substr(md5(random()::text),1,8)), service_id bigint NOT NULL REFERENCES digital_services,
  customer_id bigint NOT NULL REFERENCES users, details text NOT NULL, status text NOT NULL DEFAULT 'SUBMITTED' CHECK(status IN('SUBMITTED','UNDER_REVIEW','AWAITING_CUSTOMER','PROCESSING','COMPLETED','REJECTED','CANCELLED')),
  assigned_to bigint REFERENCES users, charge numeric(14,2) NOT NULL DEFAULT 0, paid boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE service_messages(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, request_id bigint NOT NULL REFERENCES service_requests, author_id bigint NOT NULL REFERENCES users, body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE service_documents(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, request_id bigint NOT NULL REFERENCES service_requests, stored_name text NOT NULL UNIQUE, original_name text NOT NULL, content_type text NOT NULL, size_bytes bigint NOT NULL, uploaded_by bigint NOT NULL REFERENCES users, created_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE support_tickets(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, customer_id bigint NOT NULL REFERENCES users, subject text NOT NULL, priority text NOT NULL DEFAULT 'NORMAL' CHECK(priority IN('LOW','NORMAL','HIGH','URGENT')),
  status text NOT NULL DEFAULT 'OPEN' CHECK(status IN('OPEN','IN_PROGRESS','RESOLVED','CLOSED')), assigned_to bigint REFERENCES users, sla_due_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE ticket_messages(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, ticket_id bigint NOT NULL REFERENCES support_tickets, author_id bigint NOT NULL REFERENCES users, body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE warranties(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, product_id bigint NOT NULL REFERENCES products, order_id bigint REFERENCES orders, customer_phone text NOT NULL, serial_number text NOT NULL UNIQUE, starts_on date NOT NULL, ends_on date NOT NULL CHECK(ends_on>=starts_on));
CREATE TABLE repair_jobs(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, reference text NOT NULL UNIQUE DEFAULT 'RJ-'||upper(substr(md5(random()::text),1,8)), customer_name text NOT NULL, customer_phone text NOT NULL, device text NOT NULL, problem text NOT NULL,
  status text NOT NULL DEFAULT 'RECEIVED' CHECK(status IN('RECEIVED','INSPECTING','REPAIRING','READY','COLLECTED','CANCELLED')), cost numeric(14,2) NOT NULL DEFAULT 0, technician_id bigint REFERENCES users, created_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE expenses(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, category text NOT NULL CHECK(category IN('RENT','SALARIES','ELECTRICITY','INTERNET','TRANSPORT','MARKETING','PACKAGING','MAINTENANCE','OTHER')),
  amount numeric(14,2) NOT NULL CHECK(amount>0), spent_on date NOT NULL, reference text NOT NULL, status text NOT NULL DEFAULT 'PENDING' CHECK(status IN('PENDING','APPROVED','REJECTED')), created_by bigint REFERENCES users, approved_by bigint REFERENCES users);
CREATE TABLE notifications(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE, title text NOT NULL, body text NOT NULL, read boolean NOT NULL DEFAULT false,
  email_status text NOT NULL DEFAULT 'PENDING' CHECK(email_status IN('PENDING','SENT','SKIPPED','FAILED')), email_attempts int NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE notification_preferences(user_id bigint PRIMARY KEY REFERENCES users ON DELETE CASCADE, email_enabled boolean NOT NULL DEFAULT true);
CREATE TABLE wishlist_items(user_id bigint REFERENCES users ON DELETE CASCADE, product_id bigint REFERENCES products ON DELETE CASCADE, PRIMARY KEY(user_id,product_id));
CREATE TABLE reviews(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, product_id bigint NOT NULL REFERENCES products, user_id bigint NOT NULL REFERENCES users, rating int NOT NULL CHECK(rating BETWEEN 1 AND 5), comment text, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(product_id,user_id));
CREATE TABLE cms_content(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, slot text NOT NULL, title text NOT NULL, body text, image_url text, sort_order int NOT NULL DEFAULT 0, active boolean NOT NULL DEFAULT true);
CREATE TABLE newsletter_subscribers(email text PRIMARY KEY, consented_at timestamptz NOT NULL DEFAULT now(), unsubscribed_at timestamptz);
CREATE TABLE system_settings(key text PRIMARY KEY, value text NOT NULL, description text);
CREATE TABLE audit_logs(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor_id bigint, action text NOT NULL, entity text NOT NULL, entity_id text, before_value text, after_value text, ip text, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX audit_ix ON audit_logs(created_at DESC);
