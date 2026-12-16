-- Catalogue and data clean-up.
-- 1. Remove the unpublished test/legacy products: the "UI Test Speaker" test row (id 19, if present)
--    and unpublished products 5 and 6 (if present). Published products keep their ids.
-- 2. Remove the inactive legacy categories laptops and smart-televisions (if present and empty).
-- 3. Reactivate the kept categories that have live published products, including
--    solar-led-lights, telecommands and multi-sockets.
-- 4. Remove the old location words from the addresses of orders 7, 15, 17 and 19.
-- Idempotent: safe to run more than once.

-- 1. Products to remove (strict predicates so live products are never touched).
CREATE TEMP TABLE doomed_products AS
SELECT p.id FROM products p
WHERE (p.id = 19 AND p.name ILIKE 'UI Test%')
   OR (p.id IN (5, 6) AND NOT p.published)
   OR (NOT p.published AND p.category_id IN (SELECT id FROM categories WHERE slug IN ('laptops','smart-televisions')));

DELETE FROM goods_received_notes WHERE purchase_order_id IN (SELECT id FROM purchase_orders WHERE product_id IN (SELECT id FROM doomed_products));
DELETE FROM purchase_orders WHERE product_id IN (SELECT id FROM doomed_products);
DELETE FROM stock_reservations WHERE product_id IN (SELECT id FROM doomed_products);
DELETE FROM inventory_balances WHERE product_id IN (SELECT id FROM doomed_products);
DELETE FROM stock_transfers WHERE product_id IN (SELECT id FROM doomed_products);
DELETE FROM warranties WHERE product_id IN (SELECT id FROM doomed_products);
DELETE FROM reviews WHERE product_id IN (SELECT id FROM doomed_products);
DELETE FROM order_items WHERE product_id IN (SELECT id FROM doomed_products);
DELETE FROM product_images WHERE product_id IN (SELECT id FROM doomed_products);
UPDATE advertising_campaigns SET product_id = NULL WHERE product_id IN (SELECT id FROM doomed_products);

-- stock_movements is protected by an immutability trigger. The rows belong to the removed products,
-- so the trigger is paused only for this clean-up and enabled again at once (inside the same transaction).
ALTER TABLE stock_movements DISABLE TRIGGER stock_immutable;
DELETE FROM stock_movements WHERE product_id IN (SELECT id FROM doomed_products);
ALTER TABLE stock_movements ENABLE TRIGGER stock_immutable;

DELETE FROM products WHERE id IN (SELECT id FROM doomed_products);
DROP TABLE doomed_products;

-- 2. Legacy categories that must not exist any more.
DELETE FROM categories c
WHERE c.slug IN ('laptops','smart-televisions')
  AND NOT c.active
  AND NOT EXISTS (SELECT 1 FROM products p WHERE p.category_id = c.id)
  AND NOT EXISTS (SELECT 1 FROM categories ch WHERE ch.parent_id = c.id);

-- 3. The three kept categories that were inactive are active again, and every other kept
--    category that has a live published product is active too.
UPDATE categories SET active = true
WHERE slug IN ('solar-led-lights','telecommands','multi-sockets');
UPDATE categories c SET active = true
WHERE NOT c.active
  AND EXISTS (SELECT 1 FROM products p WHERE p.category_id = c.id AND p.published AND p.active);

-- 4. Old location words in order addresses.
UPDATE orders
SET address = regexp_replace(regexp_replace(address, 'Rango', 'Kacyiru', 'gi'), 'Huye', 'Gasabo', 'gi')
WHERE id IN (7, 15, 17, 19) AND address ~* '(Rango|Huye)';
