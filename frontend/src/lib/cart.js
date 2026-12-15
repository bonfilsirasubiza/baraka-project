import { useSyncExternalStore } from "react";

const KEY = "baraka.cart";
const SAVED_KEY = "baraka.cart.saved";
const listeners = new Set();
const read = (key) => {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};
let items = read(KEY);
let saved = read(SAVED_KEY);
let drawerOpen = false;

function persist(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable: keep in memory */ }
}
function emit() { listeners.forEach((l) => l()); }
function save(next) { items = next; persist(KEY, next); emit(); }
function saveLater(next) { saved = next; persist(SAVED_KEY, next); emit(); }

const lineOf = (p, quantity, max) => ({
  productId: p.id,
  name: p.name,
  price: Number(p.discountPrice ?? p.price),
  originalPrice: p.discountPrice != null ? Number(p.price) : null,
  image: p.imageUrl ?? null,
  category: p.category ?? null,
  max,
  quantity: Math.max(1, Math.min(quantity, max)),
});

/** Guest + signed-in cart held locally; the server recalculates prices at checkout. */
export const cart = {
  get: () => items,
  saved: () => saved,
  add(p, quantity = 1) {
    const found = items.find((i) => i.productId === p.id);
    const max = Number(p.available ?? 99);
    if (max < 1) return false;
    if (found) save(items.map((i) => (i.productId === p.id ? { ...lineOf(p, i.quantity + quantity, max) } : i)));
    else save([...items, lineOf(p, quantity, max)]);
    return true;
  },
  /** Syncs stock limits from a fresh product response; returns true if the line was clamped. */
  sync(p) {
    const found = items.find((i) => i.productId === p.id);
    if (!found) return false;
    const max = Number(p.available ?? found.max);
    if (max < 1) { cart.remove(p.id); return true; }
    if (found.quantity > max || found.max !== max) {
      save(items.map((i) => (i.productId === p.id ? lineOf(p, Math.min(i.quantity, max), max) : i)));
      return found.quantity > max;
    }
    return false;
  },
  setQuantity(id, q) { save(items.map((i) => (i.productId === id ? { ...i, quantity: Math.max(1, Math.min(q, i.max)) } : i))); },
  remove(id) { save(items.filter((i) => i.productId !== id)); },
  moveToSaved(id) {
    const line = items.find((i) => i.productId === id);
    if (!line) return;
    if (!saved.some((i) => i.productId === id)) saveLater([line, ...saved]);
    save(items.filter((i) => i.productId !== id));
  },
  restore(id) {
    const line = saved.find((i) => i.productId === id);
    if (!line) return;
    if (!items.some((i) => i.productId === id)) save([...items, line]);
    saveLater(saved.filter((i) => i.productId !== id));
  },
  removeSaved(id) { saveLater(saved.filter((i) => i.productId !== id)); },
  clear() { save([]); },
};

const drawer = {
  subscribe: (l) => (listeners.add(l), () => listeners.delete(l)),
  get: () => drawerOpen,
  open() { drawerOpen = true; emit(); },
  close() { drawerOpen = false; emit(); },
};
export const cartDrawer = drawer;

export function useCart() {
  const list = useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), cart.get);
  const later = useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), cart.saved);
  return {
    items: list,
    saved: later,
    count: list.reduce((n, i) => n + i.quantity, 0),
    total: list.reduce((n, i) => n + i.price * i.quantity, 0),
    maxItems: list.reduce((n, i) => Math.max(n, i.max), 0),
  };
}

export function useCartDrawer() {
  const open = useSyncExternalStore(drawer.subscribe, drawer.get);
  return { open, show: () => drawer.open(), hide: () => drawer.close() };
}
