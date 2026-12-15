-- Cash on delivery: when the rider confirms delivery the cash is collected from the customer,
-- so the order is marked PAID through a COD payment before the delivery is closed.
-- Without this, a delivered COD order stayed UNPAID and later refunds failed the paid-amount check.
CREATE OR REPLACE FUNCTION delivery_action(p_delivery bigint, p_actor bigint, p_action text, p_note text, p_otp text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE d deliveries; o orders; v_new text; v_pay bigint;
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
  ELSIF p_action='DELIVER' THEN
    UPDATE orders SET status='DELIVERED' WHERE id=o.id;
    -- Rider collected the cash at the door: record and settle it so finance, invoices and refunds agree.
    IF o.payment_method='COD' AND o.payment_status<>'PAID' THEN
      INSERT INTO payments(order_id,reference,method,amount)
        VALUES(o.id,'COD-'||o.number,'COD',o.total) ON CONFLICT DO NOTHING;
      SELECT id INTO v_pay FROM payments WHERE order_id=o.id AND reference='COD-'||o.number;
      IF v_pay IS NOT NULL THEN PERFORM settle_payment(v_pay, p_actor); END IF;
    END IF;
  END IF;
  UPDATE deliveries SET status=v_new, agent_id=CASE WHEN p_action='REJECT' THEN NULL ELSE agent_id END,
    attempts=attempts+CASE WHEN p_action IN('DELIVER','FAIL') THEN 1 ELSE 0 END, proof_note=coalesce(p_note,proof_note),
    delivered_at=CASE WHEN v_new='DELIVERED' THEN now() END WHERE id=d.id;
  INSERT INTO delivery_assignments(delivery_id,actor_id,action,note) VALUES(d.id,p_actor,p_action,p_note);
  RETURN v_new;
END $$;
