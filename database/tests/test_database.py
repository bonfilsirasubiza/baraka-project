"""Business-rule tests against a real PostgreSQL. Applies the migrations to a throwaway database.
Usage: DB_URL=postgresql://user:pass@localhost:5432/postgres python database/tests/test_database.py"""
import json, os, pathlib, threading, unittest, uuid
import psycopg

ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = os.environ.get("DB_URL", "postgresql://postgres:postgres@localhost:5432/postgres")
NAME = "baraka_test_" + uuid.uuid4().hex[:8]
URL = BASE.rsplit("/", 1)[0] + "/" + NAME

def connect(): return psycopg.connect(URL, autocommit=True)

def setUpModule():
    with psycopg.connect(BASE, autocommit=True) as c: c.execute(f'CREATE DATABASE "{NAME}"')
    with connect() as c:
        for f in sorted((ROOT / "migrations").glob("V*.sql"), key=lambda p: int(p.name[1:].split("__")[0])):
            c.execute(f.read_text())
        seed = (ROOT / "seed-data" / "R__demo_seed.sql").read_text()
        c.execute(seed); c.execute(seed)  # must be idempotent
        # The demo seed carries live flash-sale offers for the storefront. Turn them off
        # here so totals tests measure only their own promotions.
        c.execute("UPDATE promotions SET active=false WHERE code IS NULL AND name LIKE 'DEMO%'")

def tearDownModule():
    with psycopg.connect(BASE, autocommit=True) as c: c.execute(f'DROP DATABASE "{NAME}" WITH (FORCE)')

class Base(unittest.TestCase):
    def setUp(self): self.db = connect()
    def tearDown(self): self.db.close()
    def one(self, sql, *a): return self.db.execute(sql, a).fetchone()[0]
    def user(self): return self.one("INSERT INTO users(email,password_hash,full_name) VALUES(%s,'x','T') RETURNING id", uuid.uuid4().hex + "@t.rw")
    def product(self, stock=10, price=10000, cost=6000):
        pid = self.one("INSERT INTO products(sku,name,category_id,price,purchase_cost,published) SELECT %s,'P',min(id),%s,%s,true FROM categories RETURNING id", uuid.uuid4().hex, price, cost)
        if stock: self.stock(pid, stock, cost)
        return pid
    def stock(self, pid, qty, cost=6000, wh=1, kind="PURCHASE"):
        self.db.execute("INSERT INTO stock_movements(product_id,warehouse_id,quantity,type,unit_cost,reason) VALUES(%s,%s,%s,%s,%s,'test')", (pid, wh, qty, kind, cost))
    def balance(self, pid): return self.db.execute("SELECT coalesce(sum(on_hand),0),coalesce(sum(reserved),0) FROM inventory_balances WHERE product_id=%s", (pid,)).fetchone()
    def order(self, items, customer=None, method="MTN_MOMO", zone=None, coupon=None, idem=None, db=None):
        return (db or self.db).execute("SELECT place_order(%s,'Test','+250788123456',%s::jsonb,%s,%s,"KG 11 Ave, near the market",%s,%s)",
            (customer, json.dumps([{"productId": p, "quantity": q} for p, q in items]), method, zone, coupon, idem)).fetchone()[0]
    def pay(self, oid):
        ref = uuid.uuid4().hex
        self.db.execute("INSERT INTO payments(order_id,reference,method,amount) SELECT id,%s,'MTN_MOMO',total FROM orders WHERE id=%s", (ref, oid))
        return ref, self.one("SELECT total FROM orders WHERE id=%s", oid)
    def event(self, ref, amount, ok=True, event=None):
        return self.one("SELECT apply_payment_event('MTN_MOMO',%s,%s,%s,%s)", event or uuid.uuid4().hex, ref, ok, amount)
    def status(self, oid): return self.db.execute("SELECT status,payment_status FROM orders WHERE id=%s", (oid,)).fetchone()
    def fails(self, text, fn):
        with self.assertRaises(psycopg.Error) as e: fn()
        self.assertIn(text, str(e.exception))

class Inventory(Base):
    def test_ledger_weighted_cost_and_no_negative(self):
        p = self.product(stock=10, cost=6000); self.stock(p, 10, 8000)
        self.assertEqual(7000, self.one("SELECT avg_cost FROM inventory_balances WHERE product_id=%s", p))
        self.fails("check constraint", lambda: self.stock(p, -21, kind="DAMAGE"))
        self.assertEqual((20, 0), self.balance(p))
    def test_movements_are_immutable(self):
        p = self.product()
        self.fails("immutable", lambda: self.db.execute("UPDATE stock_movements SET quantity=99 WHERE product_id=%s", (p,)))
        self.fails("immutable", lambda: self.db.execute("DELETE FROM stock_movements WHERE product_id=%s", (p,)))
    def test_concurrent_buyers_cannot_oversell(self):
        p = self.product(stock=5); results = []
        def buy():
            with connect() as c:
                try: self.order([(p, 1)], db=c); results.append("ok")
                except psycopg.Error as e: results.append("no" if "Not enough stock" in str(e) else str(e))
        ts = [threading.Thread(target=buy) for _ in range(25)]
        [t.start() for t in ts]; [t.join() for t in ts]
        self.assertEqual((5, 20), (results.count("ok"), results.count("no")), results)
        self.assertEqual((5, 5), self.balance(p))
    def test_transfer_needs_second_person(self):
        p = self.product(stock=10); a, b = self.user(), self.user()
        t = self.one("INSERT INTO stock_transfers(product_id,from_warehouse,to_warehouse,quantity,requested_by) VALUES(%s,1,2,4,%s) RETURNING id", p, a)
        self.fails("different person", lambda: self.db.execute("SELECT decide_transfer(%s,true,%s)", (t, a)))
        self.db.execute("SELECT decide_transfer(%s,true,%s)", (t, b))
        self.assertEqual([(6,), (4,)], self.db.execute("SELECT on_hand FROM inventory_balances WHERE product_id=%s ORDER BY warehouse_id", (p,)).fetchall())
    def test_purchase_order_adds_stock_only_on_receipt(self):
        p = self.product(stock=0)
        po = self.one("INSERT INTO purchase_orders(supplier_id,warehouse_id,product_id,quantity,unit_cost) VALUES(1,1,%s,10,5000) RETURNING id", p)
        self.assertEqual((0, 0), self.balance(p))
        self.db.execute("SELECT receive_purchase(%s,4,NULL)", (po,))
        self.assertEqual((4, 0), self.balance(p))
        self.fails("Invalid received", lambda: self.db.execute("SELECT receive_purchase(%s,7,NULL)", (po,)))

class Orders(Base):
    def test_checkout_totals_and_idempotency(self):
        p = self.product(); c = self.user(); key = uuid.uuid4().hex
        a = self.order([(p, 2)], c, zone=1, idem=key); b = self.order([(p, 2)], c, zone=1, idem=key)
        self.assertEqual(a, b)
        self.assertEqual((20000, 1000, 21000, 3051), self.db.execute("SELECT subtotal,delivery_fee,total,tax FROM orders WHERE id=%s", (a,)).fetchone())
        self.assertEqual((10, 2), self.balance(p))
        self.fails("already used", lambda: self.order([(p, 1)], self.user(), idem=key))
    def test_failed_line_rolls_back_whole_order(self):
        a, b = self.product(5), self.product(1); n = self.one("SELECT count(*) FROM orders")
        self.fails("Not enough stock", lambda: self.order([(a, 2), (b, 2)]))
        self.assertEqual((5, 0), self.balance(a)); self.assertEqual(n, self.one("SELECT count(*) FROM orders"))
    def test_payment_webhook_is_idempotent_and_checks_amount(self):
        p = self.product(); o = self.order([(p, 1)]); ref, total = self.pay(o)
        self.fails("Amount mismatch", lambda: self.event(ref, total - 1))
        self.assertEqual(("PENDING", "UNPAID"), self.status(o))
        self.assertEqual("CONFIRMED", self.event(ref, total, event="E1-" + ref))
        self.assertEqual("DUPLICATE", self.event(ref, total, event="E1-" + ref))
        self.assertEqual(("CONFIRMED", "PAID"), self.status(o)); self.assertEqual((9, 0), self.balance(p))
        self.assertEqual(1, self.one("SELECT count(*) FROM invoices WHERE order_id=%s", o))
    def test_failed_payment_leaves_order_pending(self):
        o = self.order([(self.product(), 1)]); ref, total = self.pay(o)
        self.assertEqual("FAILED", self.event(ref, total, ok=False)); self.assertEqual(("PENDING", "UNPAID"), self.status(o))
    def test_invalid_transition_rejected(self):
        o = self.order([(self.product(), 1)])
        self.fails("Invalid order transition", lambda: self.db.execute("UPDATE orders SET status='DELIVERED' WHERE id=%s", (o,)))
    def test_cancel_after_payment_restocks_and_owes_refund(self):
        p = self.product(); o = self.order([(p, 3)]); self.event(*self.pay(o))
        self.db.execute("SELECT cancel_order(%s,NULL)", (o,))
        self.assertEqual((10, 0), self.balance(p))
        self.assertEqual(30000, self.one("SELECT amount FROM refunds WHERE order_id=%s", o))
    def test_expired_reservation_released_and_late_payment_refunded(self):
        p = self.product(); o = self.order([(p, 2)]); ref, total = self.pay(o)
        self.db.execute("UPDATE stock_reservations SET expires_at=now()-interval '1 minute' WHERE order_id=%s", (o,))
        self.assertGreaterEqual(self.one("SELECT expire_reservations()"), 1)
        self.assertEqual((10, 0), self.balance(p))
        self.event(ref, total)
        self.assertEqual("CANCELLED", self.status(o)[0])
        self.assertEqual(total, self.one("SELECT sum(amount) FROM refunds WHERE order_id=%s", o))

class Promotions(Base):
    def coupon(self, **kw):
        code = uuid.uuid4().hex[:8]
        cols = {"name": "c", "code": code, "kind": "PERCENT", "value": 10, **kw}
        self.db.execute(f"INSERT INTO promotions({','.join(cols)}) VALUES({','.join(['%s']*len(cols))})", list(cols.values()))
        return code
    def test_usage_limit_expiry_and_release(self):
        p = self.product(); c = self.coupon(usage_limit=1)
        o = self.order([(p, 1)], coupon=c)
        self.assertEqual(9000, self.one("SELECT total FROM orders WHERE id=%s", o))
        self.fails("usage limit", lambda: self.order([(p, 1)], coupon=c))
        self.db.execute("SELECT cancel_order(%s,NULL)", (o,)); self.order([(p, 1)], coupon=c)
        self.db.execute("UPDATE promotions SET ends_at=now() WHERE code=%s", (c,))
        self.fails("invalid or expired", lambda: self.order([(p, 1)], coupon=c))
    def test_non_stackable_takes_best(self):
        p = self.product()
        self.db.execute("INSERT INTO promotions(name,kind,value,scope,target_id) VALUES('auto','PERCENT',20,'PRODUCT',%s)", (p,))
        self.fails("better discount", lambda: self.order([(p, 1)], coupon=self.coupon()))
        o = self.order([(p, 1)], coupon=self.coupon(stackable=True))
        self.assertEqual(7000, self.one("SELECT total FROM orders WHERE id=%s", o))

class DeliveryReturnsFinance(Base):
    def delivered(self, p, qty=2):
        o = self.order([(p, qty)], self.user(), zone=1); self.event(*self.pay(o)); agent = self.user()
        d, otp = self.db.execute("SELECT id,otp_code FROM deliveries WHERE order_id=%s", (o,)).fetchone()
        self.db.execute("UPDATE deliveries SET agent_id=%s,status='ASSIGNED' WHERE id=%s", (agent, d))
        act = lambda a, note=None, code=None, who=agent: self.db.execute("SELECT delivery_action(%s,%s,%s,%s,%s)", (d, who, a, note, code))
        self.fails("Delivery not found", lambda: act("ACCEPT", who=self.user()))
        act("ACCEPT"); act("COLLECT"); act("START"); act("FAIL", "nobody home"); act("START")
        self.fails("Wrong delivery code", lambda: act("DELIVER", code="bad"))
        act("DELIVER", code=otp)
        return o
    def finance(self):
        return dict(self.db.execute("SELECT * FROM finance_summary(current_date-2,current_date+2)").fetchall())
    def test_delivery_then_partial_return_and_refund(self):
        p = self.product(); before = self.finance()
        o = self.delivered(p)
        self.assertEqual("DELIVERED", self.status(o)[0])
        item = self.one("SELECT id FROM order_items WHERE order_id=%s", o)
        self.db.execute("SELECT return_order_items(%s,%s::jsonb,true,NULL)", (o, json.dumps([{"itemId": item, "quantity": 1}])))
        self.assertEqual((9, 0), self.balance(p))
        rid = self.one("SELECT id FROM refunds WHERE order_id=%s", o)
        self.db.execute("SELECT approve_refund(%s,NULL)", (rid,))
        self.fails("already processed", lambda: self.db.execute("SELECT approve_refund(%s,NULL)", (rid,)))
        self.assertEqual("PARTIALLY_REFUNDED", self.status(o)[1])
        after = self.finance(); diff = {k: after[k] - before[k] for k in after}
        self.assertEqual((20000, 10000, 10000, 6000, 1000), (diff["gross_sales"], diff["refunds"], diff["net_sales"], diff["cost_of_goods"], diff["delivery_revenue"]))
        self.assertEqual(diff["net_sales"] - diff["vat_included"] - 6000 + 1000, diff["net_profit"])
    def test_cod_delivery_records_cash_and_allows_refund(self):
        p = self.product(stock=10)
        o = self.order([(p, 2)], self.user(), method="COD", zone=1)
        self.db.execute("SELECT confirm_order(%s,NULL)", (o,))
        agent = self.user()
        d, otp = self.db.execute("SELECT id,otp_code FROM deliveries WHERE order_id=%s", (o,)).fetchone()
        self.db.execute("UPDATE deliveries SET agent_id=%s,status='ASSIGNED' WHERE id=%s", (agent, d))
        for a in ("ACCEPT", "COLLECT", "START"): self.db.execute("SELECT delivery_action(%s,%s,%s,NULL,NULL)", (d, agent, a))
        self.db.execute("SELECT delivery_action(%s,%s,'DELIVER',NULL,%s)", (d, agent, otp))
        self.assertEqual(("DELIVERED", "PAID"), self.status(o))
        self.assertEqual(1, self.one("SELECT count(*) FROM payments WHERE order_id=%s AND method='COD' AND status='CONFIRMED'", o))
        item = self.one("SELECT id FROM order_items WHERE order_id=%s", o)
        self.db.execute("SELECT return_order_items(%s,%s::jsonb,true,NULL)", (o, json.dumps([{"itemId": item, "quantity": 1}])))
        rid = self.one("SELECT id FROM refunds WHERE order_id=%s", o)
        self.db.execute("SELECT approve_refund(%s,NULL)", (rid,))
        self.assertEqual("PARTIALLY_REFUNDED", self.status(o)[1])
    def test_balances_agree_with_ledger(self):
        self.assertEqual(0, self.one("""SELECT count(*) FROM inventory_balances b WHERE on_hand <>
          (SELECT coalesce(sum(quantity),0) FROM stock_movements m WHERE m.product_id=b.product_id AND m.warehouse_id=b.warehouse_id)"""))

if __name__ == "__main__": unittest.main(verbosity=2)
