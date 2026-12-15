# Entity relationship diagram

Generated from the migrated schema by scripts/gen_erd.py (52 tables). Render with any Mermaid viewer (GitHub, VS Code, mermaid.live).

```mermaid
erDiagram
  advertising_campaigns ||--o{ advertisement_events : "campaign_id"
  products ||--o{ advertising_campaigns : "product_id"
  categories ||--o{ categories : "parent_id"
  orders ||--o{ coupon_redemptions : "order_id"
  promotions ||--o{ coupon_redemptions : "promotion_id"
  users ||--o{ customer_profiles : "user_id"
  users ||--o{ deliveries : "agent_id"
  orders ||--o{ deliveries : "order_id"
  deliveries ||--o{ delivery_assignments : "delivery_id"
  users ||--o{ expenses : "approved_by"
  users ||--o{ expenses : "created_by"
  purchase_orders ||--o{ goods_received_notes : "purchase_order_id"
  users ||--o{ goods_received_notes : "received_by"
  products ||--o{ inventory_balances : "product_id"
  warehouses ||--o{ inventory_balances : "warehouse_id"
  orders ||--o{ invoices : "order_id"
  users ||--o{ notification_preferences : "user_id"
  users ||--o{ notifications : "user_id"
  orders ||--o{ order_items : "order_id"
  products ||--o{ order_items : "product_id"
  orders ||--o{ order_status_history : "order_id"
  users ||--o{ orders : "customer_id"
  users ||--o{ orders : "staff_id"
  delivery_zones ||--o{ orders : "zone_id"
  orders ||--o{ payments : "order_id"
  users ||--o{ payments : "recorded_by"
  products ||--o{ product_images : "product_id"
  brands ||--o{ products : "brand_id"
  categories ||--o{ products : "category_id"
  suppliers ||--o{ products : "supplier_id"
  products ||--o{ purchase_orders : "product_id"
  suppliers ||--o{ purchase_orders : "supplier_id"
  warehouses ||--o{ purchase_orders : "warehouse_id"
  users ||--o{ refresh_tokens : "user_id"
  users ||--o{ refunds : "approved_by"
  orders ||--o{ refunds : "order_id"
  users ||--o{ repair_jobs : "technician_id"
  products ||--o{ reviews : "product_id"
  users ||--o{ reviews : "user_id"
  permissions ||--o{ role_permissions : "permission"
  roles ||--o{ role_permissions : "role_id"
  service_requests ||--o{ service_documents : "request_id"
  users ||--o{ service_documents : "uploaded_by"
  users ||--o{ service_messages : "author_id"
  service_requests ||--o{ service_messages : "request_id"
  users ||--o{ service_requests : "assigned_to"
  users ||--o{ service_requests : "customer_id"
  digital_services ||--o{ service_requests : "service_id"
  users ||--o{ stock_movements : "actor_id"
  products ||--o{ stock_movements : "product_id"
  suppliers ||--o{ stock_movements : "supplier_id"
  warehouses ||--o{ stock_movements : "warehouse_id"
  orders ||--o{ stock_reservations : "order_id"
  inventory_balances ||--o{ stock_reservations : "product_id"
  users ||--o{ stock_transfers : "approved_by"
  warehouses ||--o{ stock_transfers : "from_warehouse"
  products ||--o{ stock_transfers : "product_id"
  users ||--o{ stock_transfers : "requested_by"
  warehouses ||--o{ stock_transfers : "to_warehouse"
  users ||--o{ support_tickets : "assigned_to"
  users ||--o{ support_tickets : "customer_id"
  users ||--o{ ticket_messages : "author_id"
  support_tickets ||--o{ ticket_messages : "ticket_id"
  roles ||--o{ user_roles : "role_id"
  users ||--o{ user_roles : "user_id"
  users ||--o{ user_tokens : "user_id"
  orders ||--o{ warranties : "order_id"
  products ||--o{ warranties : "product_id"
  products ||--o{ wishlist_items : "product_id"
  users ||--o{ wishlist_items : "user_id"
  advertisement_events {
    bigint campaign_id PK
    text type PK
    text visitor_hash PK
    date day PK
    timestamp_with_time_zone created_at
  }
  advertising_campaigns {
    bigint id PK
    text name
    text headline
    text message
    text image_url
    bigint product_id FK
    text placement
    numeric budget
    numeric spend
    integer priority
    timestamp_with_time_zone starts_at
    timestamp_with_time_zone ends_at
    text status
  }
  audit_logs {
    bigint id PK
    bigint actor_id
    text action
    text entity
    text entity_id
    text before_value
    text after_value
    text ip
    timestamp_with_time_zone created_at
  }
  brands {
    bigint id PK
    text name
    boolean active
  }
  categories {
    bigint id PK
    text name
    text slug
    bigint parent_id FK
    boolean active
    integer sort_order
  }
  cms_content {
    bigint id PK
    text slot
    text title
    text body
    text image_url
    integer sort_order
    boolean active
  }
  coupon_redemptions {
    bigint id PK
    bigint promotion_id FK
    bigint order_id FK
    bigint customer_id
    numeric amount
    boolean released
  }
  customer_profiles {
    bigint user_id PK
    text district
    text sector
    text address
    integer loyalty_points
    text segment
    text notes
  }
  deliveries {
    bigint id PK
    bigint order_id FK
    bigint agent_id FK
    text status
    text otp_code
    integer attempts
    text proof_note
    timestamp_with_time_zone assigned_at
    timestamp_with_time_zone delivered_at
    timestamp_with_time_zone created_at
  }
  delivery_assignments {
    bigint id PK
    bigint delivery_id FK
    bigint actor_id
    text action
    text note
    timestamp_with_time_zone created_at
  }
  delivery_zones {
    bigint id PK
    text name
    text district
    text sector
    numeric fee
    numeric free_over
    integer eta_days
    boolean cod_allowed
    boolean active
  }
  digital_services {
    bigint id PK
    text name
    text institution
    text description
    numeric price
    text official_url
    boolean active
  }
  expenses {
    bigint id PK
    text category
    numeric amount
    date spent_on
    text reference
    text status
    bigint created_by FK
    bigint approved_by FK
  }
  goods_received_notes {
    bigint id PK
    bigint purchase_order_id FK
    integer quantity
    bigint received_by FK
    timestamp_with_time_zone received_at
  }
  inventory_balances {
    bigint product_id PK
    bigint warehouse_id PK
    integer on_hand
    integer reserved
    numeric avg_cost
  }
  invoices {
    bigint id PK
    bigint order_id FK
    text number
    timestamp_with_time_zone issued_at
  }
  newsletter_subscribers {
    text email PK
    timestamp_with_time_zone consented_at
    timestamp_with_time_zone unsubscribed_at
  }
  notification_preferences {
    bigint user_id PK
    boolean email_enabled
  }
  notifications {
    bigint id PK
    bigint user_id FK
    text title
    text body
    boolean read
    text email_status
    integer email_attempts
    timestamp_with_time_zone created_at
  }
  order_items {
    bigint id PK
    bigint order_id FK
    bigint product_id FK
    text name
    integer quantity
    numeric unit_price
    numeric discount
    numeric unit_cost
    integer returned_qty
  }
  order_status_history {
    bigint id PK
    bigint order_id FK
    text from_status
    text to_status
    bigint actor_id
    timestamp_with_time_zone created_at
  }
  order_transitions {
    text from_status PK
    text to_status PK
  }
  orders {
    bigint id PK
    text number
    bigint customer_id FK
    text contact_name
    text contact_phone
    text channel
    text status
    text payment_method
    text payment_status
    numeric subtotal
    numeric discount
    numeric tax
    numeric delivery_fee
    numeric total
    bigint zone_id FK
    text address
    text notes
    text idempotency_key
    bigint staff_id FK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
  }
  payment_events {
    text provider PK
    text event_id PK
    text reference
    boolean success
    timestamp_with_time_zone received_at
  }
  payments {
    bigint id PK
    bigint order_id FK
    text reference
    text method
    numeric amount
    text status
    bigint recorded_by FK
    text idempotency_key
    timestamp_with_time_zone created_at
    timestamp_with_time_zone confirmed_at
  }
  permissions {
    text code PK
    text description
  }
  product_images {
    bigint id PK
    bigint product_id FK
    text url
    integer sort_order
  }
  products {
    bigint id PK
    text sku
    text barcode
    text name
    text description
    bigint brand_id FK
    bigint category_id FK
    bigint supplier_id FK
    numeric price
    numeric discount_price
    numeric purchase_cost
    text condition
    integer warranty_months
    integer min_stock
    text image_url
    text specifications
    boolean featured
    boolean published
    boolean active
    boolean demo
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
    tsvector search
  }
  promotions {
    bigint id PK
    text name
    text code
    text kind
    numeric value
    text scope
    bigint target_id
    numeric min_order
    numeric max_discount
    integer usage_limit
    integer per_customer_limit
    boolean first_order_only
    boolean stackable
    integer priority
    timestamp_with_time_zone starts_at
    timestamp_with_time_zone ends_at
    boolean active
  }
  purchase_orders {
    bigint id PK
    bigint supplier_id FK
    bigint warehouse_id FK
    bigint product_id FK
    integer quantity
    numeric unit_cost
    integer received_qty
    text status
    text invoice_ref
    numeric paid_amount
    timestamp_with_time_zone created_at
  }
  refresh_tokens {
    text token_hash PK
    bigint user_id FK
    uuid family
    timestamp_with_time_zone expires_at
    timestamp_with_time_zone used_at
    timestamp_with_time_zone created_at
  }
  refunds {
    bigint id PK
    bigint order_id FK
    numeric amount
    text reason
    text status
    bigint approved_by FK
    timestamp_with_time_zone created_at
    timestamp_with_time_zone approved_at
  }
  repair_jobs {
    bigint id PK
    text reference
    text customer_name
    text customer_phone
    text device
    text problem
    text status
    numeric cost
    bigint technician_id FK
    timestamp_with_time_zone created_at
  }
  reviews {
    bigint id PK
    bigint product_id FK
    bigint user_id FK
    integer rating
    text comment
    timestamp_with_time_zone created_at
  }
  role_permissions {
    bigint role_id PK
    text permission PK
  }
  roles {
    bigint id PK
    text code
    text name
    boolean system
  }
  service_documents {
    bigint id PK
    bigint request_id FK
    text stored_name
    text original_name
    text content_type
    bigint size_bytes
    bigint uploaded_by FK
    timestamp_with_time_zone created_at
  }
  service_messages {
    bigint id PK
    bigint request_id FK
    bigint author_id FK
    text body
    timestamp_with_time_zone created_at
  }
  service_requests {
    bigint id PK
    text reference
    bigint service_id FK
    bigint customer_id FK
    text details
    text status
    bigint assigned_to FK
    numeric charge
    boolean paid
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
  }
  stock_movements {
    bigint id PK
    bigint product_id FK
    bigint warehouse_id FK
    integer quantity
    text type
    numeric unit_cost
    bigint supplier_id FK
    text reference
    text serial_numbers
    text reason
    bigint actor_id FK
    timestamp_with_time_zone created_at
  }
  stock_reservations {
    bigint id PK
    bigint order_id FK
    bigint product_id FK
    bigint warehouse_id
    integer quantity
    text status
    timestamp_with_time_zone expires_at
  }
  stock_transfers {
    bigint id PK
    bigint product_id FK
    bigint from_warehouse FK
    bigint to_warehouse FK
    integer quantity
    text status
    bigint requested_by FK
    bigint approved_by FK
    timestamp_with_time_zone created_at
  }
  suppliers {
    bigint id PK
    text name
    text contact_person
    text phone
    text email
    text address
    boolean active
    boolean demo
  }
  support_tickets {
    bigint id PK
    bigint customer_id FK
    text subject
    text priority
    text status
    bigint assigned_to FK
    timestamp_with_time_zone sla_due_at
    timestamp_with_time_zone created_at
  }
  system_settings {
    text key PK
    text value
    text description
  }
  ticket_messages {
    bigint id PK
    bigint ticket_id FK
    bigint author_id FK
    text body
    timestamp_with_time_zone created_at
  }
  user_roles {
    bigint user_id PK
    bigint role_id PK
  }
  user_tokens {
    text token_hash PK
    bigint user_id FK
    text purpose
    timestamp_with_time_zone expires_at
    timestamp_with_time_zone used_at
  }
  users {
    bigint id PK
    text email
    text password_hash
    text full_name
    text phone
    text status
    boolean email_verified
    integer failed_logins
    timestamp_with_time_zone locked_until
    integer token_version
    boolean marketing_consent
    boolean demo
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
  }
  warehouses {
    bigint id PK
    text name
    text location
    boolean active
  }
  warranties {
    bigint id PK
    bigint product_id FK
    bigint order_id FK
    text customer_phone
    text serial_number
    date starts_on
    date ends_on
  }
  wishlist_items {
    bigint user_id PK
    bigint product_id PK
  }
```
