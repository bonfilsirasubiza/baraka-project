import { useSyncExternalStore } from "react";

function persisted(key, max) {
  const listeners = new Set();
  let value = [];
  try {
    const raw = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(raw)) value = raw.slice(0, max);
  } catch { /* ignore */ }
  const set = (next) => {
    value = next.slice(0, max);
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
    listeners.forEach((l) => l());
  };
  const subscribe = (l) => (listeners.add(l), () => listeners.delete(l));
  return { subscribe, get: () => value, set };
}

const compareStore = persisted("baraka.compare", 4);
const recentStore = persisted("baraka.recent", 8);

/** Compare list (max 4 product ids). */
export const compare = {
  get: () => compareStore.get(),
  has: (id) => compareStore.get().includes(id),
  toggle(id) {
    const list = compareStore.get();
    if (list.includes(id)) compareStore.set(list.filter((x) => x !== id));
    else if (list.length < 4) compareStore.set([...list, id]);
  },
  remove(id) { compareStore.set(compareStore.get().filter((x) => x !== id)); },
  clear() { compareStore.set([]); },
};
export function useCompare() {
  const ids = useSyncExternalStore(compareStore.subscribe, compareStore.get);
  return { ids, toggle: compare.toggle, remove: compare.remove, clear: compare.clear, has: (id) => ids.includes(id) };
}

/** Recently viewed products kept locally (id, name, price, image, category, rating). */
export const recent = {
  get: () => recentStore.get(),
  add(p) {
    if (!p?.id) return;
    const card = { id: p.id, name: p.name, price: p.price, discountPrice: p.discountPrice, imageUrl: p.imageUrl, category: p.category, brand: p.brand, rating: p.rating, condition: p.condition, warrantyMonths: p.warrantyMonths, available: p.available, sku: p.sku };
    recentStore.set([card, ...recentStore.get().filter((x) => x.id !== p.id)]);
  },
  clear() { recentStore.set([]); },
};
export function useRecent() {
  return useSyncExternalStore(recentStore.subscribe, recentStore.get);
}

/** Small local store for recent searches. */
const searches = persisted("baraka.searches", 6);
export const searchHistory = {
  get: () => searches.get(),
  add(term) {
    const t = term.trim();
    if (t.length < 2) return;
    searches.set([t, ...searches.get().filter((x) => x.toLowerCase() !== t.toLowerCase())]);
  },
  clear() { searches.set([]); },
};
export function useSearchHistory() {
  return useSyncExternalStore(searches.subscribe, searches.get);
}
