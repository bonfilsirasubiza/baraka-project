-- DEVELOPMENT ONLY. Idempotent. Loaded only when SPRING_PROFILES_ACTIVE=dev. All records are labelled DEMO.
INSERT INTO brands(name) VALUES('Tecno'),('Itel'),('Oraimo'),('Hisense'),('HP') ON CONFLICT DO NOTHING;
INSERT INTO warehouses(name,location) VALUES('Huye Shop','Mukuru, Rango, Huye'),('Kigali Store','Kigali') ON CONFLICT DO NOTHING;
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
INSERT INTO stock_movements(product_id,warehouse_id,quantity,type,unit_cost,reference,reason)
SELECT p.id,w.id,20,'PURCHASE',p.purchase_cost,'DEMO-OPENING','DEMO opening stock' FROM products p JOIN warehouses w ON w.name='Huye Shop'
WHERE p.demo AND NOT EXISTS(SELECT 1 FROM stock_movements m WHERE m.product_id=p.id AND m.reference='DEMO-OPENING');
INSERT INTO delivery_zones(name,district,fee,free_over,eta_days,cod_allowed) SELECT * FROM (VALUES
 ('Huye town and Rango','Huye',1000,50000,1,true),('Kigali city','Kigali',3000,200000,2,true),('Other districts','Other',5000,NULL::int,4,false)) v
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
