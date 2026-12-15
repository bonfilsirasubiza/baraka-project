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
 ('DEMO-TV-01','DEMO Hisense 32 inch television','smart-televisions','Hisense',210000,NULL,170000,12,true),
 ('DEMO-LP-01','DEMO HP laptop 8GB','laptops','HP',450000,NULL,380000,6,false),
 ('DEMO-RD-01','DEMO rechargeable radio','radios',NULL,12000,NULL,8000,3,false),
 ('DEMO-TC-01','DEMO solar torch','torches',NULL,4500,NULL,2800,0,false)) v(sku,name,cat,brand,price,dp,cost,w,f)
JOIN categories c ON c.slug=v.cat LEFT JOIN brands b ON b.name=v.brand ON CONFLICT(sku) DO NOTHING;
INSERT INTO stock_movements(product_id,warehouse_id,quantity,type,unit_cost,reference,reason)
SELECT p.id,w.id,20,'PURCHASE',p.purchase_cost,'DEMO-OPENING','DEMO opening stock' FROM products p JOIN warehouses w ON w.name='Huye Shop'
WHERE p.demo AND NOT EXISTS(SELECT 1 FROM stock_movements m WHERE m.product_id=p.id AND m.reference='DEMO-OPENING');
INSERT INTO delivery_zones(name,district,fee,free_over,eta_days,cod_allowed) SELECT * FROM (VALUES
 ('Huye town and Rango','Huye',1000,50000,1,true),('Kigali city','Kigali',3000,200000,2,true),('Other districts','Other',5000,NULL::int,4,false)) v
WHERE NOT EXISTS(SELECT 1 FROM delivery_zones);
INSERT INTO digital_services(name,institution,description,price,official_url) VALUES
 ('Irembo application assistance','Irembo','Help preparing and submitting online applications. BARAKA is not an official Irembo representative.',1500,'https://irembo.gov.rw'),
 ('RRA tax assistance','RRA','Help with declarations and business tax questions. BARAKA is not an official RRA representative.',3000,'https://www.rra.gov.rw'),
 ('RSSB assistance','RSSB','Help with social security and health insurance processes. BARAKA is not an official RSSB representative.',1500,'https://www.rssb.rw'),
 ('CV preparation',NULL,'Typed, formatted and printed CV.',3000,NULL),
 ('Printing and scanning',NULL,'Document printing, scanning and photocopying. Final price depends on pages.',100,NULL)
ON CONFLICT DO NOTHING;
INSERT INTO promotions(name,code,kind,value,min_order,per_customer_limit) SELECT 'DEMO welcome coupon','KARIBU','PERCENT',5,10000,1 WHERE NOT EXISTS(SELECT 1 FROM promotions WHERE code='KARIBU');
