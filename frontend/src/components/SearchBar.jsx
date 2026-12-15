import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Clock, Loader2, Search, TrendingUp, X } from "lucide-react";
import { catalogApi } from "../services";
import { errorText } from "../lib/api";
import { money } from "../lib/format";
import { searchHistory, useSearchHistory } from "../lib/client";
import { cn } from "../lib/cn";
import { ProductImage } from "./ProductImage";

function useDebounced(value, delay = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

/**
 * Search field with autocomplete: debounced product + category matches,
 * recent searches, keyboard navigation and explicit loading/empty/error states.
 */
export default function SearchBar({ autoFocus = false, onNavigate, variant = "header", className }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const debounced = useDebounced(query.trim());
  const navigate = useNavigate();
  const wrap = useRef(null);
  const listId = useId();
  const history = useSearchHistory();

  const enabled = debounced.length >= 2;
  const results = useQuery({
    queryKey: ["search", debounced],
    queryFn: () => catalogApi.products({ q: debounced, size: 5 }),
    enabled,
    staleTime: 30_000,
  });

  const items = useMemo(() => {
    if (!enabled) return [];
    const out = [];
    const cats = (results.data?.items ?? []).reduce((acc, p) => {
      if (p.category && !acc.includes(p.category)) acc.push(p.category);
      return acc;
    }, []).filter((c) => c.toLowerCase().includes(debounced.toLowerCase())).slice(0, 2);
    cats.forEach((c) => out.push({ type: "category", key: `c-${c}`, label: c, to: `/shop?q=${encodeURIComponent(c)}` }));
    (results.data?.items ?? []).forEach((p) => out.push({ type: "product", key: `p-${p.id}`, product: p, to: `/product/${p.id}` }));
    return out;
  }, [enabled, results.data, debounced]);

  useEffect(() => {
    const onDoc = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);
  useEffect(() => { setActive(-1); }, [debounced]);

  const go = (to, term) => {
    if (term) searchHistory.add(term);
    else if (query.trim()) searchHistory.add(query);
    setOpen(false);
    setQuery("");
    onNavigate?.();
    navigate(to);
  };
  const submit = (e) => {
    e?.preventDefault();
    if (active >= 0 && items[active]) return go(items[active].to);
    if (query.trim()) go(`/shop?q=${encodeURIComponent(query.trim())}`);
  };
  const onKeyDown = (e) => {
    const count = enabled ? items.length : 0;
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((i) => (count ? (i + 1) % count : -1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => (count ? (i <= 0 ? count - 1 : i - 1) : -1)); }
    else if (e.key === "Escape") { setOpen(false); setActive(-1); }
    else if (e.key === "Enter" && enabled && items[active]) { e.preventDefault(); go(items[active].to, items[active].label ?? items[active].product?.name); }
  };

  const showPanel = open && (enabled || history.length > 0);

  return (
    <div ref={wrap} className={cn("relative", className)}>
      <form role="search" onSubmit={submit} className={cn("flex items-center gap-1 rounded-control border transition focus-within:ring-2 focus-within:ring-accent/50",
        variant === "overlay" ? "border-line bg-card" : "border-white/15 bg-white/10 focus-within:border-accent/70 focus-within:bg-white/15")}>
        <Search className={cn("ml-3 h-4 w-4 shrink-0", variant === "overlay" ? "text-ink-muted" : "text-slate-300")} aria-hidden="true" />
        <input
          value={query} autoFocus={autoFocus}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          role="combobox" aria-expanded={showPanel} aria-controls={listId} aria-autocomplete="list" aria-label="Search products"
          placeholder="Search phones, laptops, power banks…"
          className={cn("h-10 w-full bg-transparent px-2 text-sm outline-none", variant === "overlay" ? "text-ink placeholder:text-ink-muted" : "text-white placeholder:text-slate-400")}
        />
        {query && (
          <button type="button" aria-label="Clear search" className={cn("p-1.5", variant === "overlay" ? "text-ink-muted" : "text-slate-300 hover:text-white")} onClick={() => { setQuery(""); setOpen(true); }}>
            <X className="h-4 w-4" />
          </button>
        )}
        <button type="submit" className="btn-accent btn-sm mr-1 hidden sm:inline-flex">Search</button>
      </form>

      {showPanel && (
        <div id={listId} role="listbox" className="absolute left-0 right-0 top-full z-dropdown mt-2 max-h-[70vh] overflow-y-auto rounded-card border border-line bg-card p-2 text-ink shadow-e3 animate-pop">
          {!enabled && history.length > 0 && (
            <div>
              <div className="flex items-center justify-between px-2 py-1">
                <p className="flex items-center gap-1.5 text-2xs font-bold uppercase tracking-wide text-ink-muted"><Clock className="h-3 w-3" />Recent searches</p>
                <button type="button" className="text-2xs font-semibold text-brand" onClick={() => { searchHistory.clear(); setOpen(false); }}>Clear</button>
              </div>
              {history.map((h) => (
                <button key={h} type="button" role="option" aria-selected={false} className="flex w-full items-center gap-2 rounded-control px-2 py-2 text-left text-sm hover:bg-elevated" onMouseDown={(e) => e.preventDefault()} onClick={() => go(`/shop?q=${encodeURIComponent(h)}`, h)}>
                  <TrendingUp className="h-3.5 w-3.5 text-ink-muted" />{h}
                </button>
              ))}
            </div>
          )}
          {enabled && results.isLoading && <p className="flex items-center gap-2 px-3 py-4 text-sm text-ink-muted"><Loader2 className="h-4 w-4 animate-spin" />Searching…</p>}
          {enabled && results.isError && (
            <div role="alert" className="px-3 py-4 text-sm text-danger">
              {errorText(results.error)}{" "}
              <button type="button" className="font-semibold underline" onClick={() => results.refetch()}>Try again</button>
            </div>
          )}
          {enabled && results.isSuccess && items.length === 0 && (
            <p className="px-3 py-4 text-sm text-ink-muted">No products match “{debounced}”. Try another word or <Link className="link" to="/shop" onClick={() => setOpen(false)}>browse all products</Link>.</p>
          )}
          {enabled && results.isSuccess && items.length > 0 && (
            <>
              {items.map((it, i) => (
                <button key={it.key} type="button" role="option" aria-selected={i === active}
                  onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => go(it.to, it.label ?? it.product?.name)}
                  className={cn("flex w-full items-center gap-3 rounded-control px-2 py-2 text-left", i === active ? "bg-elevated" : "hover:bg-elevated/60")}>
                  {it.type === "product" ? (
                    <>
                      <span className="h-11 w-11 shrink-0 overflow-hidden rounded-control bg-elevated"><ProductImage product={it.product} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{it.product.name}</span>
                        <span className="block text-xs text-ink-muted">{it.product.category} · {money(it.product.discountPrice ?? it.product.price)}</span>
                      </span>
                    </>
                  ) : (
                    <><span className="grid h-8 w-8 place-items-center rounded-control bg-brand/10 text-xs font-bold text-brand">C</span><span className="text-sm font-semibold">Category: {it.label}</span></>
                  )}
                </button>
              ))}
              <button type="button" className="mt-1 w-full rounded-control bg-elevated px-3 py-2 text-center text-xs font-bold text-brand hover:bg-brand/10" onClick={() => go(`/shop?q=${encodeURIComponent(debounced)}`)}>
                See all results for “{debounced}”
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
