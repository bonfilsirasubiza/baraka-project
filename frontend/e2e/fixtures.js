/** Fixture data for the mocked API in Playwright tests. Shapes match the Spring Boot DTOs. */

const base = {
  condition: "NEW",
  imageUrl: null,
  images: [],
  reviews: [],
  related: [],
};

export const PRODUCTS = [
  {
    ...base,
    id: 1,
    name: "Tecno Spark 20 smartphone",
    category: "Smartphones",
    brand: "Tecno",
    price: 180000,
    discountPrice: 165000,
    available: 8,
    rating: 4.5,
    warrantyMonths: 12,
    sku: "BRK-PH-001",
    description: "A reliable smartphone with a big screen and a long battery life.",
    specifications: "Display: 6.6 inch\nStorage: 128 GB\nBattery: 5000 mAh",
  },
  {
    ...base,
    id: 2,
    name: "Oraimo 10000mAh power bank",
    category: "Power banks",
    brand: "Oraimo",
    price: 45000,
    discountPrice: null,
    available: 3,
    rating: 4.2,
    warrantyMonths: 12,
    sku: "BRK-PB-002",
    description: "A 10000mAh power bank with fast charging.",
    specifications: "Capacity: 10000 mAh\nOutput: USB-C",
  },
  {
    ...base,
    id: 3,
    name: "Sony rechargeable radio",
    category: "Radios",
    brand: "Sony",
    price: 95000,
    discountPrice: 85000,
    available: 12,
    rating: 4.8,
    warrantyMonths: 6,
    sku: "BRK-RD-003",
    description: "A rechargeable FM radio with strong sound.",
    specifications: "Battery: 12 hours\nBand: FM/AM",
  },
];

export const STORE = {
  categories: [
    { id: 1, name: "Smartphones", slug: "smartphones" },
    { id: 2, name: "Power banks", slug: "power-banks" },
    { id: 3, name: "Radios", slug: "radios" },
  ],
  brands: [
    { id: 1, name: "Tecno" },
    { id: 2, name: "Oraimo" },
    { id: 3, name: "Sony" },
  ],
  featured: PRODUCTS,
  latest: [PRODUCTS[2], PRODUCTS[0]],
  bestSellers: [PRODUCTS[0]],
  promotions: [
    { id: 1, name: "Weekend flash sale", kind: "PERCENT", value: 10, scope: "ALL", minOrder: 25000, maxDiscount: 15000, startsAt: "2020-01-01T00:00:00Z", endsAt: "2030-01-01T00:00:00Z" },
  ],
  ads: [],
  content: [],
  services: [],
  zones: [
    { id: 1, name: "Kigali city", district: "Kigali", fee: 1500, etaDays: 1, freeOver: 500000, codAllowed: true },
  ],
  settings: [],
  stats: { customers: 1250, servicesDone: 840, products: 3 },
  productsTotal: 3,
};

export const CUSTOMER = {
  id: 1,
  fullName: "Aline Uwase",
  email: "aline@example.com",
  phone: "+250788123456",
  district: "Gasabo",
  permissions: [],
};

export const STAFF = {
  id: 2,
  fullName: "Eric Nkurunziza",
  email: "eric@baraka.rw",
  phone: "+250788000111",
  district: "Gasabo",
  permissions: ["ORDER_MANAGE", "PRODUCT_READ", "STOCK_IN", "REPORT_EXPORT", "USER_MANAGE"],
};

export const DASHBOARD = {
  counts: { orders: 42, customers: 17, products: 3, pending: 5 },
  inventoryValue: 1250000,
  month: [
    { metric: "revenue", amount: 950000 },
    { metric: "order_count", amount: 18 },
  ],
  trend: [
    { day: "2026-12-01", total: 120000 },
    { day: "2026-12-02", total: 185000 },
  ],
};

export const CHECKOUT_ORDER_ID = 99;

/** Builds the order detail that GET /orders/99 returns after a mocked checkout. */
export function orderDetail(id, body = {}) {
  const lines = body.items?.length ? body.items : [{ productId: 1, quantity: 1 }];
  const items = lines.map((line, i) => {
    const product = PRODUCTS.find((p) => p.id === line.productId) ?? PRODUCTS[0];
    const unitPrice = Number(product.discountPrice ?? product.price);
    return {
      id: i + 1,
      productId: product.id,
      name: product.name,
      quantity: line.quantity,
      unitPrice,
      lineTotal: unitPrice * line.quantity,
      returnedQty: 0,
    };
  });
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const deliveryFee = body.zoneId ? 1500 : 0;
  return {
    id: Number(id),
    number: "BRK-0099",
    status: "PENDING",
    paymentStatus: "UNPAID",
    paymentMethod: body.paymentMethod ?? "MTN_MOMO",
    zoneId: body.zoneId ?? null,
    subtotal,
    discount: 0,
    deliveryFee,
    total: subtotal + deliveryFee,
    tax: 0,
    items,
    history: [{ toStatus: "PENDING", createdAt: "2026-12-15T10:00:00Z" }],
    deliveryCode: null,
    invoiceNumber: null,
  };
}
