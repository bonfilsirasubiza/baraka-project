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
    name: "HP ProBook 450 laptop",
    category: "Laptops",
    brand: "HP",
    price: 650000,
    discountPrice: null,
    available: 3,
    rating: 4.2,
    warrantyMonths: 12,
    sku: "BRK-LT-002",
    description: "A sturdy laptop for study and office work.",
    specifications: "Processor: Intel Core i5\nMemory: 8 GB",
  },
  {
    ...base,
    id: 3,
    name: "JBL Flip 6 speaker",
    category: "Speakers",
    brand: "JBL",
    price: 95000,
    discountPrice: 85000,
    available: 12,
    rating: 4.8,
    warrantyMonths: 6,
    sku: "BRK-SP-003",
    description: "A portable Bluetooth speaker with strong sound.",
    specifications: "Battery: 12 hours\nWater resistance: IP67",
  },
];

export const STORE = {
  categories: [
    { id: 1, name: "Smartphones" },
    { id: 2, name: "Laptops" },
    { id: 3, name: "Speakers" },
  ],
  brands: [
    { id: 1, name: "Tecno" },
    { id: 2, name: "HP" },
    { id: 3, name: "JBL" },
  ],
  featured: PRODUCTS,
  latest: [PRODUCTS[2], PRODUCTS[0]],
  bestSellers: [PRODUCTS[0]],
  ads: [],
  content: [],
  services: [],
  zones: [
    { id: 1, name: "Huye", district: "Huye", fee: 1500, etaDays: 1, freeOver: 500000, codAllowed: true },
  ],
  settings: [],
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
  district: "Huye",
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
