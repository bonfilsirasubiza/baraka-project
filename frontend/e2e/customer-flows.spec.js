import { expect, test } from "@playwright/test";
import { CHECKOUT_ORDER_ID, CUSTOMER, STAFF } from "./fixtures.js";
import { installMockApi } from "./mock-api.js";

test.describe("customer storefront", () => {
  test("home page renders the store and links to the shop", async ({ page }) => {
    const mock = await installMockApi(page);
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Phones and everyday electronics" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Help with the paperwork, without fixed prices" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Featured products" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "What customers say" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Frequently asked questions" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Next slide" })).toBeVisible();
    await expect(page.getByText("1,250+")).toBeVisible();
    await expect(page.getByRole("link", { name: "Tecno Spark 20 smartphone" }).first()).toBeVisible();
    await expect(page.getByText("RWF 165,000").first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Genuine products/ })).toBeVisible();
    await expect(page.getByText("Price depends on the service you need").first()).toBeVisible();
    await expect(page.getByText("Why choose Baraka")).toBeVisible();

    await page.getByRole("link", { name: "Shop now" }).click();
    await expect(page).toHaveURL(/\/shop$/);
    await expect(page.getByRole("heading", { name: "Shop electronics" })).toBeVisible();
    expect(mock.unhandled).toEqual([]);
  });

  test("home is calm and clean and the theme toggle switches to dark", async ({ page }) => {
    const mock = await installMockApi(page);
    await page.addInitScript(() => { try { localStorage.setItem("baraka.theme", "light"); } catch { /* private mode */ } });
    await page.goto("/");

    // The calm home has no flash-sale banner; the hero slideshow and services carry the page.
    await expect(page.getByRole("heading", { name: "Phones and everyday electronics" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Our services" }).first()).toBeVisible();
    await expect(page.getByText("Price depends on the service you need").first()).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    await page.getByRole("button", { name: /Switch to dark/ }).first().click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(mock.unhandled).toEqual([]);
  });

  test("quick view modal opens and closes", async ({ page }) => {
    const mock = await installMockApi(page);
    await page.goto("/shop");

    const card = page.locator("article").first();
    await card.hover();
    await card.getByRole("button", { name: "Quick view" }).click();

    // Regression guard: the overlay must stay open (a native dialog close race used to shut it at once).
    const dlg = page.getByRole("dialog", { name: "Quick view" });
    await expect(dlg).toBeVisible();
    await expect(dlg.getByRole("button", { name: "Add to cart" })).toBeVisible();
    await dlg.getByRole("button", { name: "Close" }).click();
    await expect(dlg).toBeHidden();
    expect(mock.unhandled).toEqual([]);
  });

  test("shop lists products, sorts, filters and opens a product", async ({ page }) => {
    const mock = await installMockApi(page);
    await page.goto("/shop");

    await expect(page.getByRole("heading", { name: "Shop electronics" })).toBeVisible();
    await expect(page.getByText("Showing 3 of 3 products")).toBeVisible();

    // Sort by price: low to high -> URL, API request and card order change.
    await page.getByLabel("Sort products").selectOption("price_asc");
    await expect(page).toHaveURL(/sort=price_asc/);
    await expect(page.locator("main article").first()).toContainText("Oraimo 10000mAh power bank");
    expect(mock.productRequests.at(-1).sort).toBe("price_asc");

    // Filter by category -> counting text and products update.
    // The radio is driven by the URL query, so click it and wait for the URL and checked state.
    await page.getByRole("radio", { name: "Smartphones" }).click();
    await expect(page).toHaveURL(/category=1/);
    await expect(page.getByRole("radio", { name: "Smartphones" })).toBeChecked();
    await expect(page.getByText("Showing 1 of 1 product")).toBeVisible();
    await expect(page.getByRole("link", { name: "Oraimo 10000mAh power bank" })).toHaveCount(0);

    // Clear filters -> full list returns.
    await page.getByRole("button", { name: "Clear all" }).first().click();
    await expect(page.getByText("Showing 3 of 3 products")).toBeVisible();

    // Open a product detail page.
    await page.getByRole("link", { name: "Sony rechargeable radio" }).first().click();
    await expect(page).toHaveURL(/\/product\/3$/);
    await expect(page.getByRole("heading", { name: "Sony rechargeable radio", level: 1 })).toBeVisible();
    await expect(page.getByText("RWF 85,000").first()).toBeVisible();
    expect(mock.unhandled).toEqual([]);
  });

  test("add to cart from the product page updates the drawer and the cart page", async ({ page }) => {
    const mock = await installMockApi(page);
    await page.goto("/product/1");

    await expect(page.getByRole("heading", { name: "Tecno Spark 20 smartphone", level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "Add to cart", exact: true }).click();

    const drawer = page.getByRole("dialog", { name: "Your cart (1)" });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByText("Tecno Spark 20 smartphone")).toBeVisible();
    await expect(drawer.getByText("RWF 165,000").first()).toBeVisible();

    // Increase quantity inside the drawer: subtotal doubles.
    await drawer.getByRole("button", { name: "Increase Tecno Spark 20 smartphone" }).click();
    await expect(page.getByRole("dialog", { name: "Your cart (2)" })).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Your cart (2)" }).getByText("RWF 330,000").first()).toBeVisible();

    await page.getByRole("dialog", { name: "Your cart (2)" }).getByRole("link", { name: "View cart" }).click();
    await expect(page).toHaveURL(/\/cart$/);
    await expect(page.getByRole("heading", { name: "Your cart", level: 1 })).toBeVisible();
    await expect(page.getByText("2 items in your cart")).toBeVisible();
    await expect(page.getByText("RWF 330,000").first()).toBeVisible();
    await expect(page.getByRole("link", { name: /Proceed to checkout/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Cart, 2 items" })).toBeVisible();
    expect(mock.unhandled).toEqual([]);
  });

  test("signed-in customer completes the four-step checkout", async ({ page }) => {
    const mock = await installMockApi(page, { user: CUSTOMER });
    await page.goto("/product/1");

    await page.getByRole("button", { name: "Add to cart", exact: true }).click();
    await page.getByRole("dialog", { name: "Your cart (1)" }).getByRole("link", { name: "Checkout" }).click();
    await expect(page).toHaveURL(/\/checkout$/);
    await expect(page.getByRole("heading", { name: "Checkout", level: 1 })).toBeVisible();

    // Step 1: contact details are prefilled from the customer profile.
    await expect(page.getByRole("heading", { name: "1. Contact information" })).toBeVisible();
    await expect(page.locator("#contactName")).toHaveValue(CUSTOMER.fullName);
    await expect(page.locator("#contactPhone")).toHaveValue(CUSTOMER.phone);
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 2: delivery zone and Rwandan address cascade.
    await expect(page.getByRole("heading", { name: "2. Delivery" })).toBeVisible();
    await page.locator("#zoneId").selectOption("1");
    await page.locator("#province").selectOption("Kigali");
    await page.locator("#district").selectOption("Gasabo");
    await page.locator("#sector").selectOption("Kimironko");
    await page.locator("#address").fill("KG 11 Ave, near Kimironko market");
    await expect(page.getByText(/Delivery to Kigali city costs RWF 1,500/)).toBeVisible();
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 3: payment method for a cash-on-delivery zone.
    await expect(page.getByRole("heading", { name: "3. Payment method" })).toBeVisible();
    await page.getByRole("radio", { name: /Cash on delivery/ }).check();
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 4: review, accept terms and place the order.
    await expect(page.getByRole("heading", { name: "4. Review and confirm" })).toBeVisible();
    await expect(page.getByText(`${CUSTOMER.fullName} · ${CUSTOMER.phone}`)).toBeVisible();
    await expect(page.getByText(/Kimironko sector, Gasabo district, Kigali province \(Kigali city\)/)).toBeVisible();
    await page.getByRole("checkbox", { name: /I confirm my contact and delivery details/ }).check();
    await page.getByRole("button", { name: /Place order · RWF 166,500/ }).click();

    await expect(page).toHaveURL(new RegExp(`/orders/${CHECKOUT_ORDER_ID}\\?new=1$`));
    await expect(page.getByText("Order placed successfully")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Order BRK-0099", level: 1 })).toBeVisible();
    await expect(page.getByText("Pay in cash when your order arrives.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Cart, 0 items" })).toBeVisible();

    // The request sent to the API carries the cart, zone, address and idempotency key.
    expect(mock.checkoutBodies).toHaveLength(1);
    expect(mock.checkoutBodies[0]).toMatchObject({
      contactName: CUSTOMER.fullName,
      contactPhone: CUSTOMER.phone,
      paymentMethod: "COD",
      zoneId: 1,
      coupon: null,
      items: [{ productId: 1, quantity: 1 }],
    });
    expect(mock.checkoutBodies[0].address).toContain("Kimironko sector");
    expect(mock.checkoutKeys[0]).not.toBe("");
    expect(mock.unhandled).toEqual([]);
  });
});

test.describe("admin role guard", () => {
  test("signed-out visitor is sent to the sign-in page", async ({ page }) => {
    const mock = await installMockApi(page);
    await page.goto("/admin");

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Welcome back", level: 1 })).toBeVisible();
    expect(mock.unhandled).toEqual([]);
  });

  test("customer is blocked from the admin area", async ({ page }) => {
    const mock = await installMockApi(page, { user: CUSTOMER });
    await page.goto("/admin");

    await expect(page.getByText("You do not have permission to view this page.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Good day, Aline" })).toHaveCount(0);
    await expect(page).toHaveURL(/\/admin$/);
    expect(mock.unhandled).toEqual([]);
  });

  test("staff user sees the admin dashboard", async ({ page }) => {
    const mock = await installMockApi(page, { user: STAFF });
    await page.goto("/admin");

    await expect(page.getByText("Staff overview")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Good day, Eric", level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Orders", exact: true }).first()).toBeVisible();
    await expect(page.getByText("You do not have permission to view this page.")).toHaveCount(0);
    expect(mock.unhandled).toEqual([]);
  });
});
