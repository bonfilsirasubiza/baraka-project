-- BARAKA catalogue and services update.
-- Removes Cameras, Tablets, Monitors, Gaming equipment, Laptops and Smart televisions
-- (categories, their products, banners, images and dependent rows).
-- Kept electronics: telephones and accessories, radios, telecommands, solar LED lights,
-- torches, multi-sockets and power banks.
-- Services: only the seven named services remain, each with no fixed price.
-- Price 0 means: the shop confirms the price after the request.
-- Idempotent: safe to run more than once.

-- 1. Remove banners/ads that point at removed products or mention removed electronics.
DELETE FROM advertising_campaigns a
WHERE a.product_id IN (SELECT p.id FROM products p JOIN categories c ON c.id = p.category_id
                       WHERE c.slug IN ('cameras','tablets','monitors','gaming-equipment','laptops','smart-televisions'))
   OR a.headline ~* '\y(cameras?|tablets?|monitors?|gaming|laptops?|smart televisions?|televisions?)\y'
   OR COALESCE(a.message,'') ~* '\y(cameras?|tablets?|monitors?|gaming|laptops?|smart televisions?|televisions?)\y';

-- 2. Remove dependent rows for those products, then the products, then the categories.
-- Wishlist rows and product images cascade when a product is deleted.
-- stock_movements rows are immutable by design, so those products are deactivated
-- and unpublished instead of deleted; they no longer appear anywhere in the shop.
DELETE FROM order_items
WHERE product_id IN (SELECT id FROM products WHERE category_id IN (SELECT id FROM categories WHERE slug IN ('cameras','tablets','monitors','gaming-equipment','laptops','smart-televisions')));
DELETE FROM inventory_balances
WHERE product_id IN (SELECT id FROM products WHERE category_id IN (SELECT id FROM categories WHERE slug IN ('cameras','tablets','monitors','gaming-equipment','laptops','smart-televisions')));
DELETE FROM stock_transfers
WHERE product_id IN (SELECT id FROM products WHERE category_id IN (SELECT id FROM categories WHERE slug IN ('cameras','tablets','monitors','gaming-equipment','laptops','smart-televisions')));
DELETE FROM warranties
WHERE product_id IN (SELECT id FROM products WHERE category_id IN (SELECT id FROM categories WHERE slug IN ('cameras','tablets','monitors','gaming-equipment','laptops','smart-televisions')));
DELETE FROM reviews
WHERE product_id IN (SELECT id FROM products WHERE category_id IN (SELECT id FROM categories WHERE slug IN ('cameras','tablets','monitors','gaming-equipment','laptops','smart-televisions')));
UPDATE products SET published=false, active=false, featured=false
WHERE category_id IN (SELECT id FROM categories WHERE slug IN ('cameras','tablets','monitors','gaming-equipment','laptops','smart-televisions'))
  AND id IN (SELECT product_id FROM stock_movements);
DELETE FROM products
WHERE category_id IN (SELECT id FROM categories WHERE slug IN ('cameras','tablets','monitors','gaming-equipment','laptops','smart-televisions'))
  AND id NOT IN (SELECT product_id FROM stock_movements);
UPDATE categories SET active=false
WHERE slug IN ('cameras','tablets','monitors','gaming-equipment','laptops','smart-televisions');
DELETE FROM categories
WHERE slug IN ('cameras','tablets','monitors','gaming-equipment','laptops','smart-televisions')
  AND NOT EXISTS (SELECT 1 FROM products WHERE category_id=categories.id);

-- 3. Telecommands are a kept product line: make sure the category exists.
INSERT INTO categories(name,slug,sort_order)
SELECT 'Telecommands','telecommands',27 WHERE NOT EXISTS (SELECT 1 FROM categories WHERE slug='telecommands');

-- 4. Services: only the seven named services stay. Remove requests, messages and documents
-- for every other service, then those services. The name check also removes old duplicates
-- such as 'Irembo application assistance' and test rows.
DELETE FROM service_documents
WHERE request_id IN (SELECT id FROM service_requests WHERE service_id IN (SELECT id FROM digital_services WHERE name NOT IN ('Irembo','RRA','RDB','RSSB','RURA','Bank Agent','Mobile Money')));
DELETE FROM service_messages
WHERE request_id IN (SELECT id FROM service_requests WHERE service_id IN (SELECT id FROM digital_services WHERE name NOT IN ('Irembo','RRA','RDB','RSSB','RURA','Bank Agent','Mobile Money')));
DELETE FROM service_requests
WHERE service_id IN (SELECT id FROM digital_services WHERE name NOT IN ('Irembo','RRA','RDB','RSSB','RURA','Bank Agent','Mobile Money'));
DELETE FROM digital_services
WHERE name NOT IN ('Irembo','RRA','RDB','RSSB','RURA','Bank Agent','Mobile Money');

-- 5. The seven services. Price 0 = no fixed price shown.
INSERT INTO digital_services(name,institution,description,price,official_url) VALUES
 ('Irembo','Irembo','Help preparing and submitting online applications.',0,'https://irembo.gov.rw'),
 ('RRA','RRA','Declaration and payment help for taxes.',0,'https://www.rra.gov.rw'),
 ('RDB','RDB','Business registration and other business services.',0,'https://rdb.rw'),
 ('RSSB','RSSB','Help with social security and health insurance processes.',0,'https://www.rssb.rw'),
 ('RURA','RURA','Motorcycle authorisation and other transport services.',0,'https://rura.rw'),
 ('Bank Agent','BANK_AGENT','Bank agent help with BK, BPR, Equity, I&M and others.',0,NULL),
 ('Mobile Money','MOBILE_MONEY','Help with Mobile Money where the service allows it.',0,NULL)
ON CONFLICT(name) DO UPDATE SET institution=EXCLUDED.institution, description=EXCLUDED.description,
  price=0, official_url=EXCLUDED.official_url, active=true;

-- 6. No fixed prices on the kept services either.
UPDATE digital_services SET price=0
WHERE institution IN ('Irembo','RRA','RDB','RSSB','RURA','BANK_AGENT','MOBILE_MONEY');

-- 7. Keep only categories that have live products, so the shop never shows an empty category.
UPDATE categories c SET active=false
WHERE c.active AND NOT EXISTS (SELECT 1 FROM products p WHERE p.category_id=c.id AND p.published AND p.active);
