-- DEVELOPMENT ONLY. Idempotent. Loaded only when SPRING_PROFILES_ACTIVE=dev. All records are labelled DEMO.
INSERT INTO brands(name) VALUES('Tecno'),('Itel'),('Oraimo'),('Hisense'),('HP') ON CONFLICT DO NOTHING;
INSERT INTO warehouses(name,location) VALUES('Main Shop','Rwanda'),('Kigali Store','Kigali') ON CONFLICT DO NOTHING;
INSERT INTO suppliers(name,phone,demo) SELECT 'DEMO Kigali Electronics Supply','+250788000000',true WHERE NOT EXISTS(SELECT 1 FROM suppliers WHERE name='DEMO Kigali Electronics Supply');
INSERT INTO products(sku,name,description,category_id,brand_id,price,discount_price,purchase_cost,warranty_months,featured,published,demo)
SELECT v.sku,v.name,'DEMO product for development.',c.id,b.id,v.price,v.dp,v.cost,v.w,v.f,true,true
FROM (VALUES ('DEMO-PH-01','DEMO Tecno Spark smartphone','smartphones','Tecno',135000,125000,100000,12,true),
 ('DEMO-PH-02','DEMO Itel feature phone','smartphones','Itel',15000,NULL,11000,6,true),
 ('DEMO-PB-01','DEMO Oraimo 10000mAh power bank','power-banks','Oraimo',18000,NULL,12000,6,true),
 ('DEMO-EB-01','DEMO Oraimo wireless earbuds','headphones','Oraimo',22000,19500,14000,3,false),
 ('DEMO-PH-03','DEMO solar LED light','solar-led-lights',NULL,6500,NULL,4200,12,false),
 ('DEMO-TC-01','DEMO solar torch','torches',NULL,4500,NULL,2800,0,false),
 ('DEMO-MS-01','DEMO multi-socket','multi-sockets',NULL,8000,NULL,5200,6,false),
 ('DEMO-TL-01','DEMO TV telecommand','telecommands',NULL,5000,NULL,3000,3,false),
 ('DEMO-RD-01','DEMO rechargeable radio','radios',NULL,12000,NULL,8000,3,false)) v(sku,name,cat,brand,price,dp,cost,w,f)
JOIN categories c ON c.slug=v.cat LEFT JOIN brands b ON b.name=v.brand ON CONFLICT(sku) DO NOTHING;
-- The demo seed runs after the migrations, so make the categories of these demo products visible.
UPDATE categories SET active=true WHERE slug IN ('smartphones','radios','telecommands','solar-led-lights','torches','multi-sockets','power-banks','headphones');
INSERT INTO stock_movements(product_id,warehouse_id,quantity,type,unit_cost,reference,reason)
SELECT p.id,w.id,20,'PURCHASE',p.purchase_cost,'DEMO-OPENING','DEMO opening stock' FROM products p JOIN warehouses w ON w.name='Main Shop'
WHERE p.demo AND NOT EXISTS(SELECT 1 FROM stock_movements m WHERE m.product_id=p.id AND m.reference='DEMO-OPENING');
INSERT INTO delivery_zones(name,district,fee,free_over,eta_days,cod_allowed) SELECT * FROM (VALUES
 ('Southern town','Southern',1000,50000,1,true),('Kigali city','Kigali',3000,200000,2,true),('Other districts','Other',5000,NULL::int,4,false)) v
WHERE NOT EXISTS(SELECT 1 FROM delivery_zones);
INSERT INTO digital_services(name,institution,description,price,official_url) VALUES
 ('Irembo','Irembo','Help preparing and submitting online applications.',0,'https://irembo.gov.rw'),
 ('RRA','RRA','Declaration and payment help for taxes.',0,'https://www.rra.gov.rw'),
 ('RDB','RDB','Business registration and other business services.',0,'https://rdb.rw'),
 ('RSSB','RSSB','Help with social security and health insurance processes.',0,'https://www.rssb.rw'),
 ('RURA','RURA','Motorcycle authorisation and other transport services.',0,'https://rura.rw'),
 ('Bank Agent','BANK_AGENT','Bank agent help with BK, BPR, Equity, I&M and others.',0,NULL),
 ('Mobile Money','MOBILE_MONEY','Help with Mobile Money where the service allows it.',0,NULL)
ON CONFLICT(name) DO UPDATE SET institution=EXCLUDED.institution, description=EXCLUDED.description, price=0, official_url=EXCLUDED.official_url, active=true;
INSERT INTO promotions(name,code,kind,value,min_order,per_customer_limit) SELECT 'DEMO welcome coupon','KARIBU','PERCENT',5,10000,1 WHERE NOT EXISTS(SELECT 1 FROM promotions WHERE code='KARIBU');
-- DEMO limited-time automatic offers (no code needed) so the storefront can show real flash-sale countdowns.
INSERT INTO promotions(name,kind,value,scope,min_order,max_discount,priority,starts_at,ends_at)
SELECT 'DEMO Flash sale: 10% off', 'PERCENT', 10, 'ALL', 25000, 15000, 10, now()-interval '1 day', now()+interval '10 days'
WHERE NOT EXISTS(SELECT 1 FROM promotions WHERE name='DEMO Flash sale: 10% off');
INSERT INTO promotions(name,kind,value,scope,min_order,max_discount,priority,starts_at,ends_at)
SELECT 'DEMO Weekend deal: 5% off everything', 'PERCENT', 5, 'ALL', 10000, 8000, 5, now()-interval '1 day', now()+interval '4 days'
WHERE NOT EXISTS(SELECT 1 FROM promotions WHERE name='DEMO Weekend deal: 5% off everything');

-- TEST DATA for dashboard checks. Every record starts with TEST and test users have demo=true.
-- Password for every TEST user: Test12345!
INSERT INTO users(email,password_hash,full_name,phone,email_verified,demo,status) VALUES
 ('test.superadmin@baraka.test','$2a$12$WLh3xoKCOt/g8S7AFj.2..VnaVVDR6zFdAYgkTTIB9hc2oI.80wVW','TEST Super Admin','+250788000010',true,true,'ACTIVE'),
 ('test.admin@baraka.test','$2a$12$WLh3xoKCOt/g8S7AFj.2..VnaVVDR6zFdAYgkTTIB9hc2oI.80wVW','TEST Admin User','+250788000011',true,true,'ACTIVE'),
 ('test.salesmanager@baraka.test','$2a$12$WLh3xoKCOt/g8S7AFj.2..VnaVVDR6zFdAYgkTTIB9hc2oI.80wVW','TEST Sales Manager','+250788000012',true,true,'ACTIVE'),
 ('test.salesstaff@baraka.test','$2a$12$WLh3xoKCOt/g8S7AFj.2..VnaVVDR6zFdAYgkTTIB9hc2oI.80wVW','TEST Sales Staff','+250788000013',true,true,'ACTIVE'),
 ('test.inventorymanager@baraka.test','$2a$12$WLh3xoKCOt/g8S7AFj.2..VnaVVDR6zFdAYgkTTIB9hc2oI.80wVW','TEST Inventory Manager','+250788000014',true,true,'ACTIVE'),
 ('test.deliverymanager@baraka.test','$2a$12$WLh3xoKCOt/g8S7AFj.2..VnaVVDR6zFdAYgkTTIB9hc2oI.80wVW','TEST Delivery Manager','+250788000015',true,true,'ACTIVE'),
 ('test.deliveryagent@baraka.test','$2a$12$WLh3xoKCOt/g8S7AFj.2..VnaVVDR6zFdAYgkTTIB9hc2oI.80wVW','TEST Delivery Agent','+250788000016',true,true,'ACTIVE'),
 ('test.financemanager@baraka.test','$2a$12$WLh3xoKCOt/g8S7AFj.2..VnaVVDR6zFdAYgkTTIB9hc2oI.80wVW','TEST Finance Manager','+250788000017',true,true,'ACTIVE'),
 ('test.supportagent@baraka.test','$2a$12$WLh3xoKCOt/g8S7AFj.2..VnaVVDR6zFdAYgkTTIB9hc2oI.80wVW','TEST Support Agent','+250788000018',true,true,'ACTIVE'),
 ('test.technician@baraka.test','$2a$12$WLh3xoKCOt/g8S7AFj.2..VnaVVDR6zFdAYgkTTIB9hc2oI.80wVW','TEST Technician','+250788000019',true,true,'ACTIVE'),
 ('test.warehouse@baraka.test','$2a$12$WLh3xoKCOt/g8S7AFj.2..VnaVVDR6zFdAYgkTTIB9hc2oI.80wVW','TEST Warehouse Staff','+250788000020',true,true,'ACTIVE'),
 ('test.marketing@baraka.test','$2a$12$WLh3xoKCOt/g8S7AFj.2..VnaVVDR6zFdAYgkTTIB9hc2oI.80wVW','TEST Marketing Manager','+250788000021',true,true,'ACTIVE'),
 ('test.customer@baraka.test','$2a$12$WLh3xoKCOt/g8S7AFj.2..VnaVVDR6zFdAYgkTTIB9hc2oI.80wVW','TEST Amina Customer','+250788000001',true,true,'ACTIVE'),
 ('test.customer2@baraka.test','$2a$12$WLh3xoKCOt/g8S7AFj.2..VnaVVDR6zFdAYgkTTIB9hc2oI.80wVW','TEST Eric Customer','+250788000002',true,true,'ACTIVE')
ON CONFLICT DO NOTHING;
INSERT INTO user_roles(user_id,role_id)
SELECT u.id,r.id FROM (VALUES
 ('test.superadmin@baraka.test','SUPER_ADMIN'),('test.admin@baraka.test','ADMIN'),
 ('test.salesmanager@baraka.test','SALES_MANAGER'),('test.salesstaff@baraka.test','SALES_STAFF'),
 ('test.inventorymanager@baraka.test','INVENTORY_MANAGER'),('test.deliverymanager@baraka.test','DELIVERY_MANAGER'),
 ('test.deliveryagent@baraka.test','DELIVERY_AGENT'),('test.financemanager@baraka.test','FINANCE_MANAGER'),
 ('test.supportagent@baraka.test','SUPPORT_AGENT'),('test.technician@baraka.test','TECHNICIAN'),
 ('test.warehouse@baraka.test','WAREHOUSE_STAFF'),('test.marketing@baraka.test','MARKETING_MANAGER'),
 ('test.customer@baraka.test','CUSTOMER'),('test.customer2@baraka.test','CUSTOMER')
) v(e,c) JOIN users u ON lower(u.email)=v.e JOIN roles r ON r.code=v.c ON CONFLICT DO NOTHING;
INSERT INTO customer_profiles(user_id,district,sector,address,segment,notes)
SELECT u.id,'Kigali','Gasabo','TEST Kimironko','TEST','TEST customer account' FROM users u
WHERE u.email IN ('test.customer@baraka.test','test.customer2@baraka.test') ON CONFLICT DO NOTHING;

DO $$
DECLARE
  v_cust bigint; v_cust2 bigint; v_staff bigint; v_agent bigint; v_support bigint;
  v_prod bigint; v_prod2 bigint; v_prod3 bigint; v_zone bigint;
  v_order bigint; v_pay bigint; v_svc bigint; v_ticket bigint;
BEGIN
  SELECT id INTO v_cust FROM users WHERE email='test.customer@baraka.test';
  SELECT id INTO v_cust2 FROM users WHERE email='test.customer2@baraka.test';
  SELECT id INTO v_staff FROM users WHERE email='test.salesstaff@baraka.test';
  SELECT id INTO v_agent FROM users WHERE email='test.deliveryagent@baraka.test';
  SELECT id INTO v_support FROM users WHERE email='test.supportagent@baraka.test';
  SELECT id INTO v_prod FROM products WHERE sku='DEMO-PH-01';
  SELECT id INTO v_prod2 FROM products WHERE sku='DEMO-EB-01';
  SELECT id INTO v_prod3 FROM products WHERE sku='DEMO-PB-01';
  SELECT id INTO v_zone FROM delivery_zones WHERE name='Kigali city';

  -- TEST counter sale today (paid, delivered) for today's sales card and sales trend.
  IF NOT EXISTS (SELECT 1 FROM orders WHERE idempotency_key='TEST-SEED-POS-1') THEN
    v_order := place_order(NULL,'TEST Walk-in customer','+250788000001',jsonb_build_array(jsonb_build_object('productId',v_prod,'quantity',1)),'CASH',NULL,NULL,NULL,'TEST-SEED-POS-1','POS',v_staff);
    INSERT INTO payments(order_id,reference,method,amount) VALUES(v_order,'TEST-PAY-POS-1','CASH',(SELECT total FROM orders WHERE id=v_order)) RETURNING id INTO v_pay;
    PERFORM settle_payment(v_pay, v_staff);
    UPDATE orders SET status='PROCESSING' WHERE id=v_order;
    UPDATE orders SET status='READY_FOR_PICKUP' WHERE id=v_order;
    UPDATE orders SET status='DELIVERED' WHERE id=v_order;
  END IF;
  -- TEST counter sale 2 days ago (paid, delivered) so the sales chart has more than one day.
  IF NOT EXISTS (SELECT 1 FROM orders WHERE idempotency_key='TEST-SEED-POS-2') THEN
    v_order := place_order(NULL,'TEST Walk-in customer 2','+250788000002',jsonb_build_array(jsonb_build_object('productId',v_prod3,'quantity',1)),'CASH',NULL,NULL,NULL,'TEST-SEED-POS-2','POS',v_staff);
    INSERT INTO payments(order_id,reference,method,amount) VALUES(v_order,'TEST-PAY-POS-2','CASH',(SELECT total FROM orders WHERE id=v_order)) RETURNING id INTO v_pay;
    PERFORM settle_payment(v_pay, v_staff);
    UPDATE orders SET status='PROCESSING' WHERE id=v_order;
    UPDATE orders SET status='READY_FOR_PICKUP' WHERE id=v_order;
    UPDATE orders SET status='DELIVERED' WHERE id=v_order;
    UPDATE orders SET created_at=now()-interval '2 days', updated_at=now()-interval '2 days' WHERE id=v_order;
    UPDATE invoices SET issued_at=now()-interval '2 days' WHERE order_id=v_order;
    UPDATE payments SET created_at=now()-interval '2 days' WHERE order_id=v_order;
  END IF;
  -- TEST delivery orders (one assigned, one waiting) for the deliveries page.
  IF NOT EXISTS (SELECT 1 FROM orders WHERE idempotency_key='TEST-SEED-COD-1') THEN
    v_order := place_order(v_cust,'TEST Amina Customer','+250788000001',jsonb_build_array(jsonb_build_object('productId',v_prod2,'quantity',1)),'COD',v_zone,'TEST Kigali, Gasabo, Kimironko',NULL,'TEST-SEED-COD-1','ONLINE',NULL);
    PERFORM confirm_order(v_order, v_staff);
    UPDATE deliveries SET agent_id=v_agent, status='ASSIGNED', assigned_at=now() WHERE order_id=v_order;
    INSERT INTO delivery_assignments(delivery_id,actor_id,action,note) SELECT id,v_staff,'ASSIGN','TEST seed' FROM deliveries WHERE order_id=v_order;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM orders WHERE idempotency_key='TEST-SEED-COD-2') THEN
    v_order := place_order(v_cust2,'TEST Eric Customer','+250788000002',jsonb_build_array(jsonb_build_object('productId',v_prod3,'quantity',1)),'COD',v_zone,'TEST Kigali, Gasabo',NULL,'TEST-SEED-COD-2','ONLINE',NULL);
    PERFORM confirm_order(v_order, v_staff);
  END IF;

  -- TEST service requests (open, in progress, completed).
  SELECT id INTO v_svc FROM digital_services WHERE name='Irembo';
  INSERT INTO service_requests(reference,service_id,customer_id,details,status)
  SELECT 'SR-TEST0001',v_svc,v_cust,'TEST request: help with an Irembo application.','SUBMITTED'
  WHERE NOT EXISTS (SELECT 1 FROM service_requests WHERE reference='SR-TEST0001');
  SELECT id INTO v_svc FROM digital_services WHERE name='RRA';
  INSERT INTO service_requests(reference,service_id,customer_id,details,status,assigned_to,charge)
  SELECT 'SR-TEST0002',v_svc,v_cust2,'TEST request: tax declaration help.','PROCESSING',v_support,5000
  WHERE NOT EXISTS (SELECT 1 FROM service_requests WHERE reference='SR-TEST0002');
  SELECT id INTO v_svc FROM digital_services WHERE name='RSSB';
  INSERT INTO service_requests(reference,service_id,customer_id,details,status,assigned_to,charge,paid)
  SELECT 'SR-TEST0003',v_svc,v_cust,'TEST request: RSSB registration help.','COMPLETED',v_support,7500,true
  WHERE NOT EXISTS (SELECT 1 FROM service_requests WHERE reference='SR-TEST0003');
  INSERT INTO service_messages(request_id,author_id,body)
  SELECT s.id,v_support,'TEST note: we are checking your documents.'
  FROM service_requests s WHERE s.reference IN ('SR-TEST0002','SR-TEST0003')
    AND NOT EXISTS (SELECT 1 FROM service_messages m WHERE m.request_id=s.id AND m.body='TEST note: we are checking your documents.');

  -- TEST support tickets (one open, one closed).
  INSERT INTO support_tickets(customer_id,subject,priority,status,sla_due_at)
  SELECT v_cust,'TEST Ticket: Cannot sign in','HIGH','OPEN',now()+interval '1 day'
  WHERE NOT EXISTS (SELECT 1 FROM support_tickets WHERE subject='TEST Ticket: Cannot sign in');
  INSERT INTO support_tickets(customer_id,subject,priority,status,assigned_to)
  SELECT v_cust2,'TEST Ticket: Delivery question','LOW','CLOSED',v_support
  WHERE NOT EXISTS (SELECT 1 FROM support_tickets WHERE subject='TEST Ticket: Delivery question');
  INSERT INTO ticket_messages(ticket_id,author_id,body)
  SELECT t.id,v_cust,'TEST ticket message: I cannot sign in on my phone.'
  FROM support_tickets t WHERE t.subject='TEST Ticket: Cannot sign in'
    AND NOT EXISTS (SELECT 1 FROM ticket_messages m WHERE m.ticket_id=t.id);
  INSERT INTO ticket_messages(ticket_id,author_id,body)
  SELECT t.id,v_support,'TEST reply: this is resolved.'
  FROM support_tickets t WHERE t.subject='TEST Ticket: Delivery question'
    AND NOT EXISTS (SELECT 1 FROM ticket_messages m WHERE m.ticket_id=t.id);

  -- TEST notifications, repair job and expense for the matching dashboards.
  INSERT INTO notifications(user_id,title,body)
  SELECT v_cust,'TEST notification','TEST notification body for dashboard checks.'
  WHERE NOT EXISTS (SELECT 1 FROM notifications WHERE user_id=v_cust AND title='TEST notification');
  INSERT INTO repair_jobs(reference,customer_name,customer_phone,device,problem,status,cost,technician_id)
  SELECT 'RJ-TEST001','TEST Amina Customer','+250788000001','TEST smartphone','TEST screen repair','REPAIRING',12000,
    (SELECT id FROM users WHERE email='test.technician@baraka.test')
  WHERE NOT EXISTS (SELECT 1 FROM repair_jobs WHERE reference='RJ-TEST001');
  INSERT INTO expenses(category,amount,spent_on,reference,created_by)
  SELECT 'OTHER',2500,current_date,'TEST-EXPENSE-1',(SELECT id FROM users WHERE email='test.financemanager@baraka.test')
  WHERE NOT EXISTS (SELECT 1 FROM expenses WHERE reference='TEST-EXPENSE-1');

  -- TEST banner and advertising campaign (inactive/paused so the storefront is not changed).
  INSERT INTO cms_content(slot,title,body,sort_order,active)
  SELECT 'HERO','TEST banner','TEST banner for dashboard checks.',0,false
  WHERE NOT EXISTS (SELECT 1 FROM cms_content WHERE title='TEST banner');
  INSERT INTO advertising_campaigns(name,headline,placement,status,budget)
  SELECT 'TEST campaign','TEST headline','HOME_BANNER','PAUSED',0
  WHERE NOT EXISTS (SELECT 1 FROM advertising_campaigns WHERE name='TEST campaign');

  INSERT INTO audit_logs(actor_id,action,entity,entity_id,after_value)
  SELECT (SELECT id FROM users WHERE email='test.superadmin@baraka.test'),'TEST_SEED','test_data',NULL,'Seeded TEST data for dashboard checks'
  WHERE NOT EXISTS (SELECT 1 FROM audit_logs WHERE action='TEST_SEED' AND entity='test_data');
END $$;
