import { useSyncExternalStore } from "react";

const KEY = "baraka.cart";
const listeners = new Set();
let items = load();

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}
function save(next) {
  items = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable: keep in memory */ }
  listeners.forEach((l) => l());
}

export const cart = {
  get: () => items,
  add(p, quantity = 1) {
    const found = items.find((i) => i.productId === p.id);
    const max = Number(p.available ?? 99);
    if (max < 1) return;
    const line = { productId: p.id, name: p.name, price: Number(p.discountPrice ?? p.price), image: p.imageUrl, max };
    save(found
      ? items.map((i) => (i.productId === p.id ? { ...line, quantity: Math.min(i.quantity + quantity, max) } : i))
      : [...items, { ...line, quantity: Math.min(quantity, max) }]);
  },
  setQuantity(id, q) { save(items.map((i) => (i.productId === id ? { ...i, quantity: Math.max(1, Math.min(q, i.max)) } : i))); },
  remove(id) { save(items.filter((i) => i.productId !== id)); },
  clear() { save([]); },
};

export function useCart() {
  const list = useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), cart.get);
  return { items: list, count: list.reduce((n, i) => n + i.quantity, 0), total: list.reduce((n, i) => n + i.price * i.quantity, 0) };
}
