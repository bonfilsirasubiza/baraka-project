import { CHECKOUT_ORDER_ID, DASHBOARD, PRODUCTS, STORE, orderDetail } from "./fixtures.js";

const priceOf = (p) => Number(p.discountPrice ?? p.price);

/**
 * Installs a request interceptor that answers every `/api/v1/**` call from
 * in-memory fixtures. External requests (fonts, analytics) are aborted so the
 * suite is deterministic and offline-safe.
 *
 * @param {import("@playwright/test").Page} page
 * @param {{ user?: object | null }} [options] signed-in user returned by /auth/refresh
 */
export async function installMockApi(page, { user = null } = {}) {
  const state = {
    user,
    checkoutBodies: [],
    checkoutKeys: [],
    productRequests: [],
    unhandled: [],
  };
  const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  const ok = (route, data) => json(route, { success: true, data });

  // Keep tests offline: block Google Fonts and any other third-party URL.
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (route) => route.abort());

  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/v1/, "");
    const method = request.method();
    let body = null;
    try { body = request.postDataJSON(); } catch { /* not JSON */ }

    // --- Auth ---
    if (path === "/auth/refresh" && method === "POST") {
      if (state.user) return ok(route, { accessToken: "test-access-token", user: state.user });
      return json(route, { success: false, message: "No active session" }, 401);
    }
    if (path === "/auth/login" && method === "POST") {
      if (!state.user) state.user = user ?? null;
      if (!state.user) return json(route, { success: false, message: "Invalid email or password" }, 401);
      return ok(route, { accessToken: "test-access-token", user: state.user });
    }
    if (path === "/auth/logout" && method === "POST") {
      state.user = null;
      return json(route, { success: true, message: "Signed out" });
    }

    // --- Storefront catalog ---
    if (path === "/public/store" && method === "GET") return ok(route, STORE);

    if (path === "/products" && method === "GET") {
      const params = Object.fromEntries(url.searchParams.entries());
      state.productRequests.push(params);
      let items = [...PRODUCTS];
      if (params.q) {
        const q = params.q.toLowerCase();
        items = items.filter((p) => `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(q));
      }
      if (params.category) {
        const category = STORE.categories.find((c) => String(c.id) === params.category)?.name;
        items = items.filter((p) => p.category === category);
      }
      if (params.maxPrice) items = items.filter((p) => priceOf(p) <= Number(params.maxPrice));
      if (params.inStock === "true") items = items.filter((p) => Number(p.available) > 0);
      if (params.sort === "price_asc") items.sort((a, b) => priceOf(a) - priceOf(b));
      if (params.sort === "price_desc") items.sort((a, b) => priceOf(b) - priceOf(a));
      if (params.sort === "name") items.sort((a, b) => a.name.localeCompare(b.name));
      return ok(route, { items, total: items.length, size: 12, page: 0 });
    }

    const productMatch = path.match(/^\/products\/(\d+)$/);
    if (productMatch && method === "GET") {
      const product = PRODUCTS.find((p) => p.id === Number(productMatch[1]));
      return product ? ok(route, product) : json(route, { success: false, message: "Product not found" }, 404);
    }

    if (path === "/wishlist" && method === "GET") return ok(route, []);
    if (path === "/account/notifications" && method === "GET") return ok(route, []);
    if (path === "/account" && method === "GET") {
      return ok(route, {
        fullName: state.user?.fullName ?? "",
        email: state.user?.email ?? "",
        phone: state.user?.phone ?? "",
        district: state.user?.district ?? "",
        address: "",
      });
    }

    // --- Orders and checkout ---
    if (path === "/orders/checkout" && method === "POST") {
      state.checkoutBodies.push(body ?? {});
      state.checkoutKeys.push(request.headers()["idempotency-key"] ?? "");
      return ok(route, { id: CHECKOUT_ORDER_ID, number: "BRK-0099" });
    }
    if (path === `/orders/${CHECKOUT_ORDER_ID}` && method === "GET") {
      return ok(route, orderDetail(CHECKOUT_ORDER_ID, state.checkoutBodies.at(-1)));
    }
    if (path === "/orders" && method === "GET") return ok(route, []);

    // --- Admin ---
    if (path === "/admin/dashboard" && method === "GET") return ok(route, DASHBOARD);

    state.unhandled.push(`${method} ${path}`);
    return json(route, { success: false, message: `No mock for ${method} ${path}` }, 404);
  });

  return state;
}
