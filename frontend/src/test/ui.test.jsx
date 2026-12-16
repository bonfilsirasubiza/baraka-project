import { describe, expect, it, beforeEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { cart } from "../lib/cart";
import { compare } from "../lib/client";
import { initials, money, percentOff, stockLabel, words } from "../lib/format";
import { districtsOf, provinceOfDistrict, provinces, sectorsOf } from "../lib/rwanda";
import { ProductImage } from "../components/ProductImage";
import { ConfirmDialog, Pagination, Stepper } from "../components/ui";

describe("shared formatters", () => {
  it("formats RWF without decimals and words in plain English", () => {
    expect(money(25000)).toBe("RWF 25,000");
    expect(words("OUT_FOR_DELIVERY")).toBe("Out for delivery");
    expect(words("MTN_MOMO")).toBe("MTN Mobile Money");
    expect(initials("Aline Uwase")).toBe("AU");
    expect(percentOff(20000, 15000)).toBe(25);
  });
  it("labels stock levels", () => {
    expect(stockLabel(0)).toMatchObject({ text: "Out of stock", inStock: false });
    expect(stockLabel(2)).toMatchObject({ tone: "warning", inStock: true });
    expect(stockLabel(20)).toMatchObject({ text: "In stock", tone: "success" });
  });
});

describe("cart extras", () => {
  const p = { id: 7, name: "Power bank", price: 20000, discountPrice: 15000, available: 4 };
  beforeEach(() => { cart.clear(); cart.saved().forEach((i) => cart.removeSaved(i.productId)); });
  it("saves for later and restores without losing the line", () => {
    cart.add(p, 2);
    cart.moveToSaved(p.id);
    expect(cart.get()).toHaveLength(0);
    expect(cart.saved()[0]).toMatchObject({ productId: 7, quantity: 2, price: 15000 });
    cart.restore(p.id);
    expect(cart.get()).toHaveLength(1);
    expect(cart.saved()).toHaveLength(0);
  });
  it("syncs quantity down to fresh stock and removes sold-out lines", () => {
    cart.add(p, 4);
    expect(cart.sync({ ...p, available: 2 })).toBe(true);
    expect(cart.get()[0].quantity).toBe(2);
    cart.sync({ ...p, available: 0 });
    expect(cart.get()).toHaveLength(0);
  });
});

describe("compare list", () => {
  beforeEach(() => compare.clear());
  it("toggles items and never holds more than 4", () => {
    [1, 2, 3, 4, 5].forEach((id) => compare.toggle(id));
    expect(compare.get()).toEqual([1, 2, 3, 4]);
    compare.toggle(2);
    expect(compare.get()).toEqual([1, 3, 4]);
  });
});

describe("Rwanda administrative data", () => {
  it("cascades province to district to sector", () => {
    expect(provinces).toContain("Kigali");
    expect(districtsOf("Kigali")).toContain("Gasabo");
    expect(sectorsOf("Kigali", "Gasabo")).toContain("Kimironko");
    expect(provinceOfDistrict("Gasabo")).toBe("Kigali");
    expect(provinceOfDistrict("Nowhere")).toBe("");
  });
});

describe("new shared components", () => {
  it("renders a designed fallback image for products without a photo", () => {
    render(<ProductImage product={{ name: "Tecno smartphone", category: "Smartphones" }} />);
    expect(screen.getByRole("img", { name: "Tecno smartphone" })).toBeTruthy();
    cleanup();
  });
  it("renders stepper, pagination and confirm dialog states", () => {
    render(<MemoryRouter><Stepper steps={["Contact", "Delivery"]} current={1} /><Pagination page={0} pages={3} onChange={() => {}} /><ConfirmDialog open title="Cancel order?" message="Are you sure?" onClose={() => {}} onConfirm={() => {}} /></MemoryRouter>);
    expect(screen.getByText("Delivery")).toBeTruthy();
    expect(screen.getByLabelText("Pagination")).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();
    cleanup();
  });
});
