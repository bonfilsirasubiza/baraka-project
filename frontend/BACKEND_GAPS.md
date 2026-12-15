# Backend gaps and requested endpoints

The redesigned frontend calls only existing Spring Boot endpoints (see `src/services/index.js`).
The items below are requested features whose backend support is missing. The UI is built so it can connect as soon as these exist. Nothing here is faked with mock success.

## 1. Server cart and guest merge
**Need:** `GET /api/v1/cart`, `PUT /api/v1/cart/items/{productId} {quantity}`, `DELETE /api/v1/cart/items/{productId}`, `POST /api/v1/cart/merge {items:[{productId,quantity}]}`.
**Why:** cart currently lives in `localStorage` and is sent only at checkout; there is no server cart to merge into after login.
**Suggested response:** `{ items:[{productId,name,price,discountPrice,imageUrl,quantity,available}], subtotal }`.

## 2. Product listing filters and sorting
**Need (extend `GET /api/v1/products`):**
- `sort=popular` (best selling) and `sort=rating` (top rated).
- `discount=true` (only discounted products) and `minDiscount=10`.
- `warranty=true` (or `minWarrantyMonths=6`).
- `featured=true`.
- `onSale` count aggregations for category cards.
**Current support:** `q, category, brand, minPrice, maxPrice, condition, inStock, minRating, sort=new|price_asc|price_desc|name, page, size`.

## 3. Category discovery data
**Need:** item `productCount` per category and optional `imageUrl` in `GET /api/v1/public/store` → `categories:[{id,name,slug,parent_id,product_count,image_url}]`.
**Why:** cards currently show "Browse" instead of item counts and use icon tiles instead of photos.

## 4. Homepage section manager
**Need:** CRUD for homepage sections with scheduling:
`GET/POST /api/v1/admin/homepage-sections`, `PUT/DELETE /api/v1/admin/homepage-sections/{id}`.
Body: `{ key, title, subtitle, sortOrder, visible, startsAt, endsAt, productIds[], bannerId }`.
**Suggested public shape:** `store.sections:[{ key, title, subtitle, products:[...] }]` in `/public/store`.
**Current support:** `cms_content` slots `HERO` and `TESTIMONIAL`, featured flag, ads and promotions only.

## 5. Flash sales / promotion countdown
**Need:** active storefront promotions with end dates, e.g. `store.promotions:[{ id, name, code, kind, value, scope, endsAt }]`.
**Why:** `promotions` table exists for admin, but `/public/store` does not expose active promotions or `endsAt`, so a countdown cannot show real dates.

## 6. Digital services
**Need:**
- Extra fields on `digital_services`: `estimated_days` / `processing_time`, `requirements` (text), `icon` or `image_url` — expose them in `/public/store.services`.
- Service request status history (`GET /api/v1/service-requests/{id}/history`): `[{status, note, createdAt, by}]` for a full timeline (current timeline is derived from `status`).
- Service payment endpoint (`POST /api/v1/service-requests/{id}/pay`) or reuse of `/payments` so customers can pay the assistance charge online.
- Notification to the customer when a document is uploaded or status changes (status change already calls `notify_user`).

## 7. Customer account
**Need:**
- `POST /api/v1/account/password {currentPassword,newPassword}` for signed-in password change (currently only email reset).
- `POST /api/v1/account/avatar` (multipart image, max 2 MB) and `avatarUrl` in `GET /account` for profile photo + crop.
- `POST /api/v1/account/notifications/{id}/read` and `DELETE /api/v1/account/notifications/{id}` (currently only "mark all read").
- Per-category notification preferences (`orders`, `promotions`, `services`) in addition to `email_enabled`.
- `GET /api/v1/account/loyalty` → `{ points, tier, history }` for the loyalty rewards tab.

## 8. Orders
**Need:**
- Product summary and thumbnails in `GET /api/v1/orders` (`items:[{name,imageUrl,quantity}]`) to show product summary in the list without opening each order.
- Estimated delivery date / tracking URL in `GET /orders/{id}`.
- Optional `POST /api/v1/orders/{id}/reorder` returning a cart payload (workaround: "Buy again" can reuse product ids client-side).
- Separate customer order tracking endpoint is not required if `GET /orders/{id}` keeps `history` and `deliveryCode`.

## 9. Product details
**Need:**
- Photo reviews: `reviews:[{ ..., imageUrls:[] }]` plus upload endpoint for review photos.
- Product questions and answers: `GET /products/{id}/questions`, `POST /products/{id}/questions`, `POST /questions/{id}/answers`.
- Video URL on product (`videoUrl`) for the gallery (gallery already renders multiple images).
- Reviews pagination (currently last 20).

## 10. Product media, import and labels (admin)
**Need:**
- Gallery CRUD: `GET/POST/DELETE /api/v1/admin/resources/products/{id}/images` (table `product_images` exists but no admin endpoint is exposed through `ResourceController`).
- Bulk product import: `POST /api/v1/admin/products/import` (multipart CSV/XLSX) returning `{created,updated,errors[]}`.
- Bulk product export: `GET /api/v1/admin/products/export?format=csv|xlsx`.
- Printable barcode/SKU labels: optional client-side printing is possible from SKU/barcode data; dedicated label PDF endpoint would help: `GET /api/v1/admin/products/labels?ids=1,2&format=pdf`.

## 11. Roles
**Need:** `DELETE /api/v1/admin/roles/{id}` and `GET /api/v1/admin/roles/{id}/permissions` (list is already embedded in `GET /admin/roles`). Role permission update already exists.

## 12. Delivery
**Need:**
- Proof of delivery upload: `POST /api/v1/delivery/jobs/{id}/proof` (multipart photo or signature data URL, optional note) — current action accepts only `{action, note, otp}`.
- Delivery history endpoint: `GET /api/v1/delivery/jobs?status=history` or `GET /api/v1/delivery/jobs/history` (current list is used and filtered client-side).
- Customer-facing delivery tracking events in `GET /orders/{id}` (`deliveryEvents:[{status,note,createdAt}]`).

## 13. Dashboard and reports
**Need:**
- Date range and comparison parameters on `GET /api/v1/admin/dashboard?from=YYYY-MM-DD&to=YYYY-MM-DD&compare=previous` returning `{current, previous, changePct}`.
- Recent activity feed (`GET /admin/dashboard/activity`) and low-stock alert list (`GET /admin/inventory/alerts`) with configurable thresholds.
- The current dashboard returns fixed counts, current month metrics and a 30-day trend, which the UI displays as-is.

## 14. Homepage advertisements
**Note:** impression and click tracking already exist (`POST /public/ads/{id}/events`). Ads returned by `/public/store` do not include `endsAt`; add it if banners should show countdowns.
