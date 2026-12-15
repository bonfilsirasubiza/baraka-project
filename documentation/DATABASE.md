# Database

PostgreSQL 16, managed by Flyway. **Never edit an applied migration**: add a new `V<n>__name.sql`.

- V1__schema.sql: 52 tables. Money is `numeric` (RWF whole francs). Check constraints prevent negative stock, invalid phones (`^\+2507[0-9]{8}$`), and bad statuses.
- V2__business_rules.sql: immutable `stock_movements` and `audit_logs`; `apply_movement` (ledger to balance, weighted average cost); `place_order`, `confirm_order`, `cancel_order`, `expire_reservations`, `settle_payment`, `apply_payment_event`, `return_order_items`, `approve_refund`, `delivery_action`, `receive_purchase`, `decide_transfer`, `finance_summary`; order status guard trigger; low-stock notification trigger.
- V3__reference_data.sql: permissions, 13 roles and their mappings, system settings, 26 categories.
- Demo data: `database/seed-data/R__demo_seed.sql`, loaded only with the `dev` profile. Eight products named DEMO, two warehouses, three delivery zones, five digital services, coupon KARIBU, and two live automatic flash-sale offers (10% and 5% off) so the storefront countdown is real data. No demo customers, orders or analytics exist.

ERD: database/erd/ERD.md (generated; rerun `python scripts/gen_erd.py` after schema changes).

## Finance formulas (finance_summary)
gross_sales = sum of item subtotals of invoiced, non-cancelled orders in the period; discounts = their discounts; refunds = approved refunds in the period; net_sales = gross_sales - discounts - refunds; vat_included = tax inside net sales; cost_of_goods = unit cost at sale of units not returned; gross_profit = net_sales - vat_included - cost_of_goods; operating_expenses = approved expenses in the period; net_profit = gross_profit + delivery_revenue - operating_expenses. Check DATABASE tests and V2 for the exact SQL before relying on figures for tax filing.

## Known gaps in the model
No separate carts tables (cart is in the browser), product variants, warehouse bin locations, loyalty tables, coupons table (coupons are promotions with a code), or sales table (counter sales are orders with channel POS).
