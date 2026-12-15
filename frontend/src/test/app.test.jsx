import { describe, expect, it, beforeEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { cart } from "../lib/cart";
import { money, PHONE } from "../lib/format";
import { schemaFor, toPayload } from "../components/Form";
import { Badge, Table } from "../components/ui";

describe("money and phone", () => {
  it("shows RWF without decimals", () => expect(money("12500.00")).toBe("RWF 12,500"));
  it("accepts only Rwandan mobile numbers", () => {
    expect(PHONE.test("+250788123456")).toBe(true);
    expect(PHONE.test("0788123456")).toBe(false);
    expect(PHONE.test("+254788123456")).toBe(false);
  });
});

describe("cart", () => {
  beforeEach(() => cart.clear());
  const p = { id: 1, name: "Radio", price: 12000, discountPrice: 10000, available: 3 };
  it("uses the offer price and never exceeds available stock", () => {
    cart.add(p, 2);
    cart.add(p, 5);
    expect(cart.get()).toHaveLength(1);
    expect(cart.get()[0]).toMatchObject({ price: 10000, quantity: 3 });
  });
  it("ignores sold-out products", () => {
    cart.add({ ...p, available: 0 });
    expect(cart.get()).toHaveLength(0);
  });
});

describe("forms", () => {
  const fields = [{ name: "phone", type: "tel", required: true }, { name: "qty", type: "number", min: 1 }, { name: "note" }];
  it("validates like the server", () => {
    expect(schemaFor(fields).safeParse({ phone: "123", qty: "2", note: "" }).success).toBe(false);
    expect(schemaFor(fields).safeParse({ phone: "+250788123456", qty: "0", note: "" }).success).toBe(false);
    expect(schemaFor(fields).safeParse({ phone: "+250788123456", qty: "2", note: "" }).success).toBe(true);
  });
  it("sends typed values", () => expect(toPayload(fields, { phone: "+250788123456", qty: "2", note: "" })).toEqual({ phone: "+250788123456", qty: 2, note: null }));
});

describe("shared components", () => {
  it("shows an empty state and readable badges", () => {
    render(<><Table columns={[]} rows={[]} empty="No orders." /><Badge value="OUT_FOR_DELIVERY" /></>);
    expect(screen.getByText("No orders.")).toBeTruthy();
    expect(screen.getByText("Out for delivery")).toBeTruthy();
    cleanup();
  });
});
