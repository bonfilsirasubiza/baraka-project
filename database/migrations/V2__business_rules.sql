-- Invariants live in the database so no application path can bypass them.
CREATE FUNCTION reject_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION '% rows are immutable; record a reversing entry instead', TG_TABLE_NAME USING ERRCODE='P0001'; END $$;
CREATE TRIGGER stock_immutable BEFORE UPDATE OR DELETE ON stock_movements FOR EACH ROW EXECUTE FUNCTION reject_change();
CREATE TRIGGER audit_immutable BEFORE UPDATE OR DELETE ON audit_logs FOR EACH ROW EXECUTE FUNCTION reject_change();

-- Ledger -> balance, with weighted average cost on purchases.
CREATE FUNCTION apply_movement() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO inventory_balances(product_id,warehouse_id) VALUES(NEW.product_id,NEW.warehouse_id) ON CONFLICT DO NOTHING;
  UPDATE inventory_balances SET
    avg_cost = CASE WHEN NEW.quantity>0 AND NEW.type IN('PURCHASE','TRANSFER_IN') AND NEW.unit_cost IS NOT NULL
               THEN round((on_hand*avg_cost + NEW.quantity*NEW.unit_cost)/(on_hand+NEW.quantity),2) ELSE avg_cost END,
    on_hand = on_hand + NEW.quantity
  WHERE product_id=NEW.product_id AND warehouse_id=NEW.warehouse_id;
  RETURN NEW;
END $$;
CREATE TRIGGER stock_apply AFTER INSERT ON stock_movements FOR EACH ROW EXECUTE FUNCTION apply_movement();

CREATE TABLE order_transitions(from_status text, to_status text, PRIMARY KEY(from_status,to_status));
INSERT INTO order_transitions VALUES
 ('PENDING','CONFIRMED'),('PENDING','CANCELLED'),('CONFIRMED','PROCESSING'),('CONFIRMED','CANCELLED'),
 ('PROCESSING','READY_FOR_PICKUP'),('PROCESSING','DISPATCHED'),('PROCESSING','CANCELLED'),
 ('READY_FOR_PICKUP','DELIVERED'),('READY_FOR_PICKUP','CANCELLED'),('DISPATCHED','OUT_FOR_DELIVERY'),('DISPATCHED','CANCELLED'),
 ('OUT_FOR_DELIVERY','DELIVERED'),('OUT_FOR_DELIVERY','DISPATCHED'),
 ('DELIVERED','RETURN_REQUESTED'),('DELIVERED','RETURNED'),('RETURN_REQUESTED','RETURNED'),('RETURN_REQUESTED','DELIVERED'),
 ('RETURNED','REFUNDED'),('CANCELLED','REFUNDED');

CREATE FUNCTION notify_user(p_user bigint, p_title text, p_body text) RETURNS void LANGUAGE sql AS
$$ INSERT INTO notifications(user_id,title,body) SELECT p_user,p_title,p_body WHERE p_user IS NOT NULL $$;

CREATE FUNCTION guard_order_status() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='UPDATE' AND NEW.status=OLD.status THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' AND NOT EXISTS(SELECT 1 FROM order_transitions WHERE from_status=OLD.status AND to_status=NEW.status) THEN
    RAISE EXCEPTION 'Invalid order transition % -> %', OLD.status, NEW.status USING ERRCODE='P0001'; END IF;
  INSERT INTO order_status_history(order_id,from_status,to_status,actor_id)
    VALUES(NEW.id, CASE WHEN TG_OP='UPDATE' THEN OLD.status END, NEW.status, nullif(current_setting('app.actor',true),'')::bigint);
  PERFORM notify_user(NEW.customer_id, 'Order '||NEW.number, 'Status: '||replace(NEW.status,'_',' '));
  RETURN NEW;
END $$;
CREATE TRIGGER order_status_guard AFTER INSERT OR UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION guard_order_status();

CREATE FUNCTION setting(p_key text, p_default text) RETURNS text LANGUAGE sql STABLE AS
$$ SELECT coalesce((SELECT value FROM system_settings WHERE key=p_key),p_default) $$;

CREATE FUNCTION effective_price(p products) RETURNS numeric LANGUAGE sql IMMUTABLE AS $$ SELECT coalesce(p.discount_price,p.price) $$;

-- Discount a single promotion gives on one order line.
CREATE FUNCTION line_discount(pr promotions, p products, qty int) RETURNS numeric LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN NOT (pr.scope='ALL' OR (pr.scope='PRODUCT' AND pr.target_id=p.id) OR (pr.scope='CATEGORY' AND pr.target_id=p.category_id) OR (pr.scope='BRAND' AND pr.target_id=p.brand_id)) THEN 0
    ELSE least(coalesce(p.discount_price,p.price)*qty, coalesce(pr.max_discount, 'Infinity'::numeric), CASE pr.kind
      WHEN 'PERCENT' THEN round(coalesce(p.discount_price,p.price)*qty*pr.value/100)
      WHEN 'FIXED' THEN pr.value*qty
      ELSE coalesce(p.discount_price,p.price)*(qty/2) END) END $$;

/* Atomic checkout. p_items: [{"productId":1,"quantity":2}]. Prices, discounts, tax and fees are
   computed here; nothing money-related is accepted from the client. */
CREATE FUNCTION place_order(p_customer bigint, p_name text, p_phone text, p_items jsonb, p_method text, p_zone bigint,
  p_address text, p_coupon text, p_idem text, p_channel text DEFAULT 'ONLINE', p_staff bigint DEFAULT NULL) RETURNS bigint
LANGUAGE plpgsql AS $$
DECLARE v_order bigint; v_item record; v_p products; v_line numeric; v_sub numeric:=0; v_auto numeric:=0; v_disc numeric;
  v_coupon promotions; v_cd numeric:=0; v_fee numeric:=0; v_zone delivery_zones; v_rate numeric; v_left int; v_take int; b record; v_total numeric;
BEGIN
  IF p_idem IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext(p_idem));
    SELECT id INTO v_order FROM orders WHERE idempotency_key=p_idem;
    IF FOUND THEN
      IF (SELECT customer_id FROM orders WHERE id=v_order) IS DISTINCT FROM p_customer THEN RAISE EXCEPTION 'Idempotency key already used' USING ERRCODE='P0001'; END IF;
      RETURN v_order;
    END IF;
  END IF;
  IF p_items IS NULL OR jsonb_array_length(p_items)=0 THEN RAISE EXCEPTION 'Cart is empty' USING ERRCODE='P0001'; END IF;
  IF p_zone IS NOT NULL THEN
    SELECT * INTO v_zone FROM delivery_zones WHERE id=p_zone AND active;
    IF NOT FOUND THEN RAISE EXCEPTION 'Delivery zone unavailable' USING ERRCODE='P0001'; END IF;
    IF coalesce(trim(p_address),'')='' THEN RAISE EXCEPTION 'Delivery address is required' USING ERRCODE='P0001'; END IF;
  END IF;
  IF p_method='COD' AND (p_zone IS NULL OR NOT v_zone.cod_allowed) THEN RAISE EXCEPTION 'Cash on delivery is not available here' USING ERRCODE='P0001'; END IF;
  IF p_method='CASH' AND p_channel='ONLINE' AND p_zone IS NOT NULL THEN RAISE EXCEPTION 'Cash at store requires store pickup' USING ERRCODE='P0001'; END IF;

  INSERT INTO orders(number,customer_id,contact_name,contact_phone,channel,payment_method,subtotal,total,zone_id,address,idempotency_key,staff_id)
  VALUES('BRK-'||to_char(now() AT TIME ZONE 'Africa/Kigali','YYYYMMDD')||'-'||lpad(nextval('order_number_seq')::text,5,'0'),
         p_customer,p_name,p_phone,p_channel,p_method,0,0,p_zone,p_address,p_idem,p_staff) RETURNING id INTO v_order;

  -- products are locked in id order to avoid deadlocks
  FOR v_item IN SELECT (e->>'productId')::bigint pid, sum((e->>'quantity')::int)::int qty FROM jsonb_array_elements(p_items) e GROUP BY 1 ORDER BY 1 LOOP
    IF v_item.qty IS NULL OR v_item.qty<=0 THEN RAISE EXCEPTION 'Quantity must be positive' USING ERRCODE='P0001'; END IF;
    SELECT * INTO v_p FROM products WHERE id=v_item.pid AND published AND active;
    IF NOT FOUND THEN RAISE EXCEPTION 'Product % is not available', v_item.pid USING ERRCODE='P0001'; END IF;
    v_line := effective_price(v_p)*v_item.qty;
    SELECT coalesce((SELECT line_discount(pr,v_p,v_item.qty) FROM promotions pr
      WHERE pr.active AND pr.code IS NULL AND now()>=pr.starts_at AND (pr.ends_at IS NULL OR now()<pr.ends_at) AND line_discount(pr,v_p,v_item.qty)>0
      ORDER BY pr.priority DESC, line_discount(pr,v_p,v_item.qty) DESC LIMIT 1),0) INTO v_disc;
    INSERT INTO order_items(order_id,product_id,name,quantity,unit_price,discount,unit_cost)
      VALUES(v_order,v_p.id,v_p.name,v_item.qty,effective_price(v_p),v_disc,v_p.purchase_cost);
    v_sub := v_sub+v_line; v_auto := v_auto+v_disc; v_left := v_item.qty;
    FOR b IN SELECT ib.warehouse_id, ib.on_hand-ib.reserved AS free FROM inventory_balances ib JOIN warehouses w ON w.id=ib.warehouse_id
             WHERE ib.product_id=v_p.id AND w.active ORDER BY ib.warehouse_id FOR UPDATE OF ib LOOP
      EXIT WHEN v_left=0;
      v_take := least(v_left,b.free);
      CONTINUE WHEN v_take<=0;
      UPDATE inventory_balances SET reserved=reserved+v_take WHERE product_id=v_p.id AND warehouse_id=b.warehouse_id;
      INSERT INTO stock_reservations(order_id,product_id,warehouse_id,quantity,expires_at)
        VALUES(v_order,v_p.id,b.warehouse_id,v_take, CASE WHEN p_method IN('COD','CASH') THEN now()+interval '3 days'
          ELSE now()+make_interval(mins=>setting('reservation_minutes','30')::int) END);
      v_left := v_left-v_take;
    END LOOP;
    IF v_left>0 THEN RAISE EXCEPTION 'Not enough stock for %', v_p.name USING ERRCODE='P0001'; END IF;
  END LOOP;

  IF coalesce(trim(p_coupon),'')<>'' THEN
    SELECT * INTO v_coupon FROM promotions WHERE upper(code)=upper(trim(p_coupon)) AND active AND now()>=starts_at AND (ends_at IS NULL OR now()<ends_at) FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Coupon is invalid or expired' USING ERRCODE='P0001'; END IF;
    IF v_sub<v_coupon.min_order THEN RAISE EXCEPTION 'Order is below the coupon minimum' USING ERRCODE='P0001'; END IF;
    IF v_coupon.usage_limit IS NOT NULL AND (SELECT count(*) FROM coupon_redemptions WHERE promotion_id=v_coupon.id AND NOT released)>=v_coupon.usage_limit THEN
      RAISE EXCEPTION 'Coupon usage limit reached' USING ERRCODE='P0001'; END IF;
    IF (v_coupon.per_customer_limit IS NOT NULL OR v_coupon.first_order_only) AND p_customer IS NULL THEN RAISE EXCEPTION 'Sign in to use this coupon' USING ERRCODE='P0001'; END IF;
    IF v_coupon.per_customer_limit IS NOT NULL AND (SELECT count(*) FROM coupon_redemptions WHERE promotion_id=v_coupon.id AND customer_id=p_customer AND NOT released)>=v_coupon.per_customer_limit THEN
      RAISE EXCEPTION 'You have already used this coupon' USING ERRCODE='P0001'; END IF;
    IF v_coupon.first_order_only AND EXISTS(SELECT 1 FROM orders WHERE customer_id=p_customer AND id<>v_order AND status<>'CANCELLED') THEN
      RAISE EXCEPTION 'Coupon is for first orders only' USING ERRCODE='P0001'; END IF;
    SELECT coalesce(sum(line_discount(v_coupon,p,i.quantity)),0) INTO v_cd FROM order_items i JOIN products p ON p.id=i.product_id WHERE i.order_id=v_order;
    IF v_coupon.kind='FIXED' AND v_coupon.scope='ALL' THEN v_cd := v_coupon.value; END IF;
    v_cd := least(v_cd, coalesce(v_coupon.max_discount,v_cd));
    -- stacking rule: stackable coupons add to automatic offers, otherwise the larger one wins
    IF NOT v_coupon.stackable THEN
      IF v_cd<=v_auto THEN RAISE EXCEPTION 'Current offers already give a better discount than this coupon' USING ERRCODE='P0001'; END IF;
      UPDATE order_items SET discount=0 WHERE order_id=v_order; v_auto:=0;
    END IF;
    v_cd := least(v_cd, v_sub-v_auto);
    INSERT INTO coupon_redemptions(promotion_id,order_id,customer_id,amount) VALUES(v_coupon.id,v_order,p_customer,v_cd);
  END IF;

  v_disc := v_auto+v_cd;
  IF p_zone IS NOT NULL THEN v_fee := CASE WHEN v_zone.free_over IS NOT NULL AND v_sub-v_disc>=v_zone.free_over THEN 0 ELSE v_zone.fee END; END IF;
  v_total := v_sub-v_disc+v_fee;
  v_rate := setting('vat_rate','18')::numeric;  -- prices are VAT inclusive
  UPDATE orders SET subtotal=v_sub, discount=v_disc, delivery_fee=v_fee, total=v_total, tax=round((v_sub-v_disc)*v_rate/(100+v_rate)) WHERE id=v_order;
  RETURN v_order;
END $$;

-- Turns reservations into SALE ledger entries and opens invoice/delivery.
CREATE FUNCTION confirm_order(p_order bigint, p_actor bigint) RETURNS void LANGUAGE plpgsql AS $$
DECLARE o orders; r record; v_cost numeric;
BEGIN
  SELECT * INTO o FROM orders WHERE id=p_order FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found' USING ERRCODE='P0002'; END IF;
  IF o.status<>'PENDING' THEN RAISE EXCEPTION 'Only pending orders can be confirmed' USING ERRCODE='P0001'; END IF;
  PERFORM set_config('app.actor', coalesce(p_actor::text,''), true);
  FOR r IN SELECT * FROM stock_reservations WHERE order_id=p_order AND status='ACTIVE' ORDER BY product_id,warehouse_id LOOP
    SELECT avg_cost INTO v_cost FROM inventory_balances WHERE product_id=r.product_id AND warehouse_id=r.warehouse_id FOR UPDATE;
    UPDATE inventory_balances SET reserved=reserved-r.quantity WHERE product_id=r.product_id AND warehouse_id=r.warehouse_id;
    INSERT INTO stock_movements(product_id,warehouse_id,quantity,type,unit_cost,reference,reason,actor_id)
      VALUES(r.product_id,r.warehouse_id,-r.quantity,'SALE',v_cost,o.number,'Customer sale',p_actor);
    UPDATE stock_reservations SET status='CONSUMED' WHERE id=r.id;
  END LOOP;
  UPDATE order_items i SET unit_cost = coalesce((SELECT round(sum(-m.quantity*m.unit_cost)/sum(-m.quantity),2) FROM stock_movements m
    WHERE m.reference=o.number AND m.type='SALE' AND m.product_id=i.product_id AND m.unit_cost>0), i.unit_cost) WHERE i.order_id=p_order;
  UPDATE orders SET status='CONFIRMED', updated_at=now() WHERE id=p_order;
  INSERT INTO invoices(order_id,number) VALUES(p_order, setting('invoice_prefix','INV')||'-'||lpad(nextval('invoice_number_seq')::text,6,'0'));
  IF o.zone_id IS NOT NULL THEN
    INSERT INTO deliveries(order_id,otp_code) VALUES(p_order, lpad((('x'||substr(md5(gen_random_uuid()::text),1,7))::bit(28)::int % 1000000)::text,6,'0'));
  END IF;
END $$;

CREATE FUNCTION cancel_order(p_order bigint, p_actor bigint) RETURNS void LANGUAGE plpgsql AS $$
DECLARE o orders; r record; v_paid numeric;
BEGIN
  SELECT * INTO o FROM orders WHERE id=p_order FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found' USING ERRCODE='P0002'; END IF;
  PERFORM set_config('app.actor', coalesce(p_actor::text,''), true);
  UPDATE orders SET status='CANCELLED', updated_at=now() WHERE id=p_order;  -- trigger rejects illegal cancels
  FOR r IN SELECT * FROM stock_reservations WHERE order_id=p_order AND status<>'RELEASED' ORDER BY product_id,warehouse_id LOOP
    IF r.status='ACTIVE' THEN
      UPDATE inventory_balances SET reserved=reserved-r.quantity WHERE product_id=r.product_id AND warehouse_id=r.warehouse_id;
    ELSE
      INSERT INTO stock_movements(product_id,warehouse_id,quantity,type,reference,reason,actor_id)
        VALUES(r.product_id,r.warehouse_id,r.quantity,'RETURN',o.number,'Order cancelled',p_actor);
    END IF;
    UPDATE stock_reservations SET status='RELEASED' WHERE id=r.id;
  END LOOP;
  UPDATE coupon_redemptions SET released=true WHERE order_id=p_order;
  UPDATE deliveries SET status='CANCELLED' WHERE order_id=p_order AND status<>'DELIVERED';
  SELECT coalesce(sum(amount),0) INTO v_paid FROM payments WHERE order_id=p_order AND status='CONFIRMED';
  IF v_paid>0 THEN INSERT INTO refunds(order_id,amount,reason) VALUES(p_order,v_paid,'Order cancelled'); END IF;
END $$;

CREATE FUNCTION expire_reservations() RETURNS int LANGUAGE plpgsql AS $$
DECLARE r record; n int:=0;
BEGIN
  FOR r IN SELECT o.id FROM orders o WHERE o.status='PENDING' AND o.payment_status='UNPAID'
      AND EXISTS(SELECT 1 FROM stock_reservations s WHERE s.order_id=o.id AND s.status='ACTIVE' AND s.expires_at<now()) FOR UPDATE SKIP LOCKED LOOP
    PERFORM cancel_order(r.id,NULL); n:=n+1;
  END LOOP;
  RETURN n;
END $$;

CREATE FUNCTION settle_payment(p_payment bigint, p_actor bigint) RETURNS void LANGUAGE plpgsql AS $$
DECLARE pay payments; o orders; v_paid numeric;
BEGIN
  SELECT * INTO pay FROM payments WHERE id=p_payment FOR UPDATE;
  IF pay.status='CONFIRMED' THEN RETURN; END IF;
  SELECT * INTO o FROM orders WHERE id=pay.order_id FOR UPDATE;
  UPDATE payments SET status='CONFIRMED', confirmed_at=now(), recorded_by=p_actor WHERE id=p_payment;
  SELECT sum(amount) INTO v_paid FROM payments WHERE order_id=o.id AND status='CONFIRMED';
  UPDATE orders SET payment_status=CASE WHEN v_paid>=total THEN 'PAID' ELSE 'PARTIAL' END WHERE id=o.id;
  IF o.status='CANCELLED' THEN  -- money arrived after cancellation or expiry: owe it back
    INSERT INTO refunds(order_id,amount,reason) VALUES(o.id,pay.amount,'Payment received for a cancelled order');
  ELSIF o.status='PENDING' AND v_paid>=o.total THEN PERFORM confirm_order(o.id,p_actor);
  END IF;
  PERFORM notify_user(o.customer_id,'Payment received','RWF '||round(pay.amount)||' for order '||o.number);
END $$;

-- Provider callback: idempotent on (provider,event_id); amount must match what we asked for.
CREATE FUNCTION apply_payment_event(p_provider text, p_event text, p_reference text, p_success boolean, p_amount numeric) RETURNS text LANGUAGE plpgsql AS $$
DECLARE pay payments;
BEGIN
  SELECT * INTO pay FROM payments WHERE reference=p_reference AND method=p_provider FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown payment reference' USING ERRCODE='P0002'; END IF;
  INSERT INTO payment_events(provider,event_id,reference,success) VALUES(p_provider,p_event,p_reference,p_success) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN 'DUPLICATE'; END IF;
  IF pay.status='CONFIRMED' THEN RETURN 'ALREADY_CONFIRMED'; END IF;
  IF NOT p_success THEN UPDATE payments SET status='FAILED' WHERE id=pay.id; RETURN 'FAILED'; END IF;
  IF p_amount IS DISTINCT FROM pay.amount THEN RAISE EXCEPTION 'Amount mismatch' USING ERRCODE='P0001'; END IF;
  PERFORM settle_payment(pay.id,NULL);
  RETURN 'CONFIRMED';
END $$;

-- p_items: [{"itemId":1,"quantity":1}]. Restocks only sellable goods.
CREATE FUNCTION return_order_items(p_order bigint, p_items jsonb, p_restock boolean, p_actor bigint) RETURNS numeric LANGUAGE plpgsql AS $$
DECLARE o orders; e record; i order_items; v_wh bigint; v_refund numeric:=0; v_coupon numeric; v_net numeric;
BEGIN
  SELECT * INTO o FROM orders WHERE id=p_order FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found' USING ERRCODE='P0002'; END IF;
  IF o.status NOT IN('DELIVERED','RETURN_REQUESTED') THEN RAISE EXCEPTION 'Only delivered orders can be returned' USING ERRCODE='P0001'; END IF;
  PERFORM set_config('app.actor', coalesce(p_actor::text,''), true);
  v_coupon := o.discount - (SELECT coalesce(sum(discount),0) FROM order_items WHERE order_id=p_order);
  SELECT sum(unit_price*quantity-discount) INTO v_net FROM order_items WHERE order_id=p_order;
  FOR e IN SELECT (x->>'itemId')::bigint id, (x->>'quantity')::int qty FROM jsonb_array_elements(p_items) x LOOP
    SELECT * INTO i FROM order_items WHERE id=e.id AND order_id=p_order FOR UPDATE;
    IF NOT FOUND OR e.qty IS NULL OR e.qty<=0 OR e.qty>i.quantity-i.returned_qty THEN RAISE EXCEPTION 'Invalid return quantity' USING ERRCODE='P0001'; END IF;
    UPDATE order_items SET returned_qty=returned_qty+e.qty WHERE id=i.id;
    v_refund := v_refund + round((i.unit_price*i.quantity-i.discount)*e.qty/i.quantity * (1 - v_coupon/nullif(v_net,0)));
    IF p_restock THEN
      SELECT warehouse_id INTO v_wh FROM stock_reservations WHERE order_id=p_order AND product_id=i.product_id ORDER BY id LIMIT 1;
      INSERT INTO stock_movements(product_id,warehouse_id,quantity,type,reference,reason,actor_id)
        VALUES(i.product_id,v_wh,e.qty,'RETURN',o.number,'Customer return',p_actor);
    END IF;
  END LOOP;
  IF NOT EXISTS(SELECT 1 FROM order_items WHERE order_id=p_order AND returned_qty<quantity) THEN
    UPDATE orders SET status='RETURNED' WHERE id=p_order; END IF;
  IF v_refund>0 THEN INSERT INTO refunds(order_id,amount,reason) VALUES(p_order,v_refund,'Returned goods'); END IF;
  RETURN v_refund;
END $$;

CREATE FUNCTION approve_refund(p_refund bigint, p_actor bigint) RETURNS void LANGUAGE plpgsql AS $$
DECLARE r refunds; v_paid numeric; v_done numeric;
BEGIN
  SELECT * INTO r FROM refunds WHERE id=p_refund;
  IF NOT FOUND THEN RAISE EXCEPTION 'Refund not found' USING ERRCODE='P0002'; END IF;
  PERFORM 1 FROM orders WHERE id=r.order_id FOR UPDATE;
  SELECT * INTO r FROM refunds WHERE id=p_refund FOR UPDATE;
  IF r.status<>'PENDING' THEN RAISE EXCEPTION 'Refund already processed' USING ERRCODE='P0001'; END IF;
  SELECT coalesce(sum(amount),0) INTO v_paid FROM payments WHERE order_id=r.order_id AND status='CONFIRMED';
  SELECT coalesce(sum(amount),0) INTO v_done FROM refunds WHERE order_id=r.order_id AND status='APPROVED';
  IF v_done+r.amount>v_paid THEN RAISE EXCEPTION 'Refunds cannot exceed the amount paid' USING ERRCODE='P0001'; END IF;
  UPDATE refunds SET status='APPROVED', approved_by=p_actor, approved_at=now() WHERE id=p_refund;
  PERFORM set_config('app.actor', coalesce(p_actor::text,''), true);
  UPDATE orders SET payment_status=CASE WHEN v_done+r.amount>=v_paid THEN 'REFUNDED' ELSE 'PARTIALLY_REFUNDED' END,
    status=CASE WHEN v_done+r.amount>=v_paid AND status IN('RETURNED','CANCELLED') THEN 'REFUNDED' ELSE status END WHERE id=r.order_id;
END $$;

-- Delivery workflow keeps the order status in step.
CREATE FUNCTION delivery_action(p_delivery bigint, p_actor bigint, p_action text, p_note text, p_otp text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE d deliveries; o orders; v_new text;
BEGIN
  SELECT * INTO d FROM deliveries WHERE id=p_delivery FOR UPDATE;
  IF NOT FOUND OR d.agent_id IS DISTINCT FROM p_actor THEN RAISE EXCEPTION 'Delivery not found' USING ERRCODE='P0002'; END IF;
  v_new := CASE
    WHEN p_action='ACCEPT' AND d.status='ASSIGNED' THEN 'ACCEPTED'
    WHEN p_action='REJECT' AND d.status='ASSIGNED' THEN 'PENDING'
    WHEN p_action='COLLECT' AND d.status='ACCEPTED' THEN 'COLLECTED'
    WHEN p_action='START' AND d.status IN('COLLECTED','FAILED') THEN 'IN_TRANSIT'
    WHEN p_action='DELIVER' AND d.status='IN_TRANSIT' THEN 'DELIVERED'
    WHEN p_action='FAIL' AND d.status='IN_TRANSIT' THEN 'FAILED' END;
  IF v_new IS NULL THEN RAISE EXCEPTION 'Action % is not allowed while delivery is %', p_action, d.status USING ERRCODE='P0001'; END IF;
  IF p_action='FAIL' AND coalesce(trim(p_note),'')='' THEN RAISE EXCEPTION 'Explain why the delivery failed' USING ERRCODE='P0001'; END IF;
  IF p_action='DELIVER' AND p_otp IS DISTINCT FROM d.otp_code THEN RAISE EXCEPTION 'Wrong delivery code' USING ERRCODE='P0001'; END IF;
  SELECT * INTO o FROM orders WHERE id=d.order_id FOR UPDATE;
  PERFORM set_config('app.actor', p_actor::text, true);
  IF p_action='COLLECT' THEN
    IF o.status='CONFIRMED' THEN UPDATE orders SET status='PROCESSING' WHERE id=o.id; END IF;
    UPDATE orders SET status='DISPATCHED' WHERE id=o.id;
  ELSIF p_action='START' THEN UPDATE orders SET status='OUT_FOR_DELIVERY' WHERE id=o.id;
  ELSIF p_action='FAIL' THEN UPDATE orders SET status='DISPATCHED' WHERE id=o.id;
  ELSIF p_action='DELIVER' THEN UPDATE orders SET status='DELIVERED' WHERE id=o.id;
  END IF;
  UPDATE deliveries SET status=v_new, agent_id=CASE WHEN p_action='REJECT' THEN NULL ELSE agent_id END,
    attempts=attempts+CASE WHEN p_action IN('DELIVER','FAIL') THEN 1 ELSE 0 END, proof_note=coalesce(p_note,proof_note),
    delivered_at=CASE WHEN v_new='DELIVERED' THEN now() END WHERE id=d.id;
  INSERT INTO delivery_assignments(delivery_id,actor_id,action,note) VALUES(d.id,p_actor,p_action,p_note);
  RETURN v_new;
END $$;

CREATE FUNCTION receive_purchase(p_po bigint, p_qty int, p_actor bigint) RETURNS void LANGUAGE plpgsql AS $$
DECLARE po purchase_orders;
BEGIN
  SELECT * INTO po FROM purchase_orders WHERE id=p_po FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Purchase order not found' USING ERRCODE='P0002'; END IF;
  IF po.status IN('CANCELLED','RECEIVED') OR p_qty IS NULL OR p_qty<=0 OR p_qty>po.quantity-po.received_qty THEN
    RAISE EXCEPTION 'Invalid received quantity' USING ERRCODE='P0001'; END IF;
  INSERT INTO goods_received_notes(purchase_order_id,quantity,received_by) VALUES(p_po,p_qty,p_actor);
  INSERT INTO stock_movements(product_id,warehouse_id,quantity,type,unit_cost,supplier_id,reference,reason,actor_id)
    VALUES(po.product_id,po.warehouse_id,p_qty,'PURCHASE',po.unit_cost,po.supplier_id,'PO-'||po.id,'Goods received',p_actor);
  UPDATE purchase_orders SET received_qty=received_qty+p_qty, status=CASE WHEN received_qty+p_qty=quantity THEN 'RECEIVED' ELSE 'PARTIAL' END WHERE id=p_po;
  UPDATE products SET purchase_cost=po.unit_cost WHERE id=po.product_id;
END $$;

CREATE FUNCTION decide_transfer(p_id bigint, p_approve boolean, p_actor bigint) RETURNS void LANGUAGE plpgsql AS $$
DECLARE t stock_transfers; b inventory_balances;
BEGIN
  SELECT * INTO t FROM stock_transfers WHERE id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Transfer not found' USING ERRCODE='P0002'; END IF;
  IF t.status<>'PENDING' THEN RAISE EXCEPTION 'Transfer already decided' USING ERRCODE='P0001'; END IF;
  IF t.requested_by=p_actor THEN RAISE EXCEPTION 'A different person must approve the transfer' USING ERRCODE='P0001'; END IF;
  IF p_approve THEN
    SELECT * INTO b FROM inventory_balances WHERE product_id=t.product_id AND warehouse_id=t.from_warehouse FOR UPDATE;
    IF b.on_hand IS NULL OR b.on_hand-b.reserved<t.quantity THEN RAISE EXCEPTION 'Not enough free stock to transfer' USING ERRCODE='P0001'; END IF;
    INSERT INTO stock_movements(product_id,warehouse_id,quantity,type,unit_cost,reference,reason,actor_id) VALUES
      (t.product_id,t.from_warehouse,-t.quantity,'TRANSFER_OUT',b.avg_cost,'TR-'||t.id,'Approved transfer',p_actor),
      (t.product_id,t.to_warehouse,t.quantity,'TRANSFER_IN',b.avg_cost,'TR-'||t.id,'Approved transfer',p_actor);
  END IF;
  UPDATE stock_transfers SET status=CASE WHEN p_approve THEN 'APPROVED' ELSE 'REJECTED' END, approved_by=p_actor WHERE id=p_id;
END $$;

/* Finance definitions (see documentation/FINANCE_GUIDE.md). Sales are recognised on the Kigali date the invoice is issued,
   refunds on approval date, expenses on spend date. All values VAT inclusive unless named. */
CREATE FUNCTION finance_summary(p_from date, p_to date) RETURNS TABLE(metric text, amount numeric) LANGUAGE sql STABLE AS $$
  WITH sales AS (SELECT o.* FROM orders o JOIN invoices i ON i.order_id=o.id
        WHERE (i.issued_at AT TIME ZONE 'Africa/Kigali')::date BETWEEN p_from AND p_to AND NOT EXISTS
        (SELECT 1 FROM order_status_history h WHERE h.order_id=o.id AND h.to_status='CANCELLED')),
  s AS (SELECT coalesce(sum(subtotal),0) gross, coalesce(sum(discount),0) disc, coalesce(sum(tax),0) vat, coalesce(sum(delivery_fee),0) dfee, count(*) n FROM sales),
  c AS (SELECT coalesce(sum(it.unit_cost*(it.quantity-it.returned_qty)),0) cogs FROM order_items it JOIN sales ON sales.id=it.order_id),
  r AS (SELECT coalesce(sum(r.amount),0) refunds FROM refunds r WHERE r.status='APPROVED' AND (r.approved_at AT TIME ZONE 'Africa/Kigali')::date BETWEEN p_from AND p_to
        AND r.order_id IN (SELECT order_id FROM invoices) AND NOT EXISTS(SELECT 1 FROM order_status_history h WHERE h.order_id=r.order_id AND h.to_status='CANCELLED')),
  e AS (SELECT coalesce(sum(amount),0) exp FROM expenses WHERE status='APPROVED' AND spent_on BETWEEN p_from AND p_to),
  cash AS (SELECT coalesce(sum(amount) FILTER (WHERE method IN('CASH','COD')),0) cash, coalesce(sum(amount) FILTER (WHERE method IN('MTN_MOMO','AIRTEL_MONEY')),0) momo,
        coalesce(sum(amount),0) received FROM payments WHERE status='CONFIRMED' AND (confirmed_at AT TIME ZONE 'Africa/Kigali')::date BETWEEN p_from AND p_to),
  calc AS (SELECT *, gross-disc-refunds AS net FROM s,c,r,e,cash)
  SELECT v.m, v.a FROM calc, LATERAL (VALUES ('order_count',n::numeric),('gross_sales',gross),('discounts',disc),('refunds',refunds),('net_sales',net),('vat_included',vat),
    ('cost_of_goods',cogs),('gross_profit',net-vat-cogs),('delivery_revenue',dfee),('operating_expenses',exp),('net_profit',net-vat-cogs+dfee-exp),
    ('payments_received',received),('cash_payments',cash),('mobile_money_payments',momo),
    ('outstanding',(SELECT coalesce(sum(o.total - coalesce((SELECT sum(amount) FROM payments p WHERE p.order_id=o.id AND p.status='CONFIRMED'),0)),0)
        FROM orders o WHERE o.status NOT IN('CANCELLED','RETURNED','REFUNDED') AND o.payment_status IN('UNPAID','PARTIAL')))) v(m,a)
$$;

-- Alert stock staff once when free stock drops to the product threshold.
CREATE FUNCTION low_stock_alert() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_total int; v_min int; v_name text;
BEGIN
  IF NEW.quantity>0 THEN RETURN NEW; END IF;
  SELECT coalesce(sum(on_hand),0) INTO v_total FROM inventory_balances WHERE product_id=NEW.product_id;
  SELECT min_stock,name INTO v_min,v_name FROM products WHERE id=NEW.product_id;
  IF v_total<=v_min AND v_total-NEW.quantity>v_min THEN
    INSERT INTO notifications(user_id,title,body) SELECT DISTINCT ur.user_id,'Low stock',v_name||': '||v_total||' left'
      FROM user_roles ur JOIN role_permissions rp ON rp.role_id=ur.role_id WHERE rp.permission='STOCK_IN';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER stock_low AFTER INSERT ON stock_movements FOR EACH ROW EXECUTE FUNCTION low_stock_alert();
