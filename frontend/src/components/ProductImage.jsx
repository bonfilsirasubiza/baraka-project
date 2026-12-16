import { useState } from "react";
import { BatteryCharging, Flashlight, Headphones, Lightbulb, Package, PlugZap, Radio, SlidersHorizontal, Smartphone, Star } from "lucide-react";
import { cn } from "../lib/cn";
import { productImageFor } from "../data/images";

const RULES = [
  [/phone|smart|mobile|iphone|android|tecno|itel|infinix|samsung a|redmi/i, Smartphone],
  [/telecommand|remote/i, SlidersHorizontal],
  [/solar|led light/i, Lightbulb],
  [/torch|flashlight/i, Flashlight],
  [/multi.?socket|plug|extension/i, PlugZap],
  [/radio|fm|am\//i, Radio],
  [/power ?bank|charger|battery|cable|adapter/i, BatteryCharging],
  [/earbud|headphone|earphone|headset/i, Headphones],
];

function iconFor(product) {
  const text = `${product?.category ?? ""} ${product?.name ?? ""}`;
  return RULES.find(([re]) => re.test(text))?.[1] ?? (product?.category ? Package : Package);
}

/**
 * Product image with a category-specific fallback. Never shows an empty box:
 * missing photos get a designed tile with the right category icon.
 */
export function ProductImage({ product, src, alt, className, imgClass, priority = false, iconClass }) {
  const online = product ? productImageFor(product) : null;
  const ownSrc = (src ?? product?.imageUrl) || null;
  const sources = [ownSrc, online?.image, online?.fallback].filter((v, i, a) => v && a.indexOf(v) === i);
  const altText = alt ?? (product?.name || "Product photo");
  const [stage, setStage] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const url = sources[stage] ?? null;
  if (url) {
    return (
      <span className={cn("relative block h-full w-full overflow-hidden bg-elevated", className)}>
        {!loaded && <span aria-hidden="true" className="skeleton absolute inset-0 rounded-none" />}
        <img src={url} alt={altText} loading={priority ? "eager" : "lazy"} decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => { setLoaded(false); setStage((s) => s + 1); }}
          className={cn("absolute inset-0 h-full w-full object-cover transition duration-500", loaded ? "opacity-100" : "opacity-0", imgClass)} />
      </span>
    );
  }
  const Icon = iconFor(product);
  return (
    <div role="img" aria-label={alt ?? product?.name ?? "Product image"} className={cn("flex h-full w-full items-center justify-center bg-elevated p-6 text-ink-muted", className)}>      <Icon className={cn("h-1/3 w-1/3 max-h-6 max-w-6 h-6 w-6 opacity-80", iconClass)} strokeWidth={1.75} aria-hidden="true" />
    </div>
  );
}

export function RatingStars({ value = 0, count, size = "sm", className }) {
  const rating = Number(value) || 0;
  const px = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4";
  return (
    <span className={cn("inline-flex items-center gap-1", className)} aria-label={`Rated ${rating} out of 5${count != null ? ` from ${count} reviews` : ""}`}>
      <span className="flex" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} className={cn(px, i <= Math.round(rating) ? "fill-warning text-warning" : "fill-transparent text-line")} strokeWidth={1.8} />
        ))}
      </span>
      {rating > 0 && <span className="text-xs font-semibold text-ink">{rating.toFixed(1)}</span>}
      {count != null && <span className="text-xs text-ink-muted">({count})</span>}
    </span>
  );
}
