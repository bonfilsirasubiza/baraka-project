import { useState } from "react";
import { BatteryCharging, Camera, Headphones, Laptop, Microwave, Package, Printer, Radio, Refrigerator, Smartphone, Speaker, Star, Tv, Watch } from "lucide-react";
import { cn } from "../lib/cn";

const RULES = [
  [/phone|smart|mobile|iphone|android|tecno|itel|infinix|samsung a|redmi/i, Smartphone],
  [/laptop|computer|notebook|chromebook|macbook|hp|dell|lenovo/i, Laptop],
  [/tv|television|screen|monitor|projector/i, Tv],
  [/radio|fm|am\//i, Radio],
  [/power ?bank|charger|battery|cable|adapter/i, BatteryCharging],
  [/speaker|sound|soundbar|home theatre|subwoofer/i, Speaker],
  [/camera|cctv|webcam|gopro/i, Camera],
  [/print|scanner/i, Printer],
  [/fridge|refrigerator|freezer/i, Refrigerator],
  [/microwave|oven|cooker|kettle|iron|blender|fan|heater/i, Microwave],
  [/earphone|headphone|earbud|headset/i, Headphones],
  [/watch|smartwatch|band/i, Watch],
];
const PALETTES = [
  "from-[#e8f4ff] to-[#d7e6ff] text-[#2864F0]",
  "from-[#e6fbfa] to-[#d0f3f7] text-[#0e8da3]",
  "from-[#eef1ff] to-[#e0e6ff] text-[#4f46e5]",
  "from-[#fff4e5] to-[#ffe6c7] text-[#b45309]",
  "from-[#f3e8ff] to-[#e9d5ff] text-[#7e22ce]",
];

function iconFor(product) {
  const text = `${product?.category ?? ""} ${product?.name ?? ""}`;
  return RULES.find(([re]) => re.test(text))?.[1] ?? (product?.category ? Package : Package);
}
function paletteFor(product) {
  const seed = String(product?.category ?? product?.name ?? "x").split("").reduce((n, c) => n + c.charCodeAt(0), 0);
  return PALETTES[seed % PALETTES.length];
}

/**
 * Product image with a category-specific fallback. Never shows an empty box:
 * missing photos get a designed tile with the right category icon.
 */
export function ProductImage({ product, src, alt, className, imgClass, priority = false, iconClass }) {
  const [failed, setFailed] = useState(false);
  const url = src ?? product?.imageUrl;
  if (url && !failed) {
    return <img src={url} alt={alt ?? product?.name ?? "Product"} loading={priority ? "eager" : "lazy"} decoding="async" onError={() => setFailed(true)} className={cn("h-full w-full object-contain", imgClass, className)} />;
  }
  const Icon = iconFor(product);
  return (
    <div role="img" aria-label={alt ?? product?.name ?? "Product image"} className={cn("flex h-full w-full items-center justify-center bg-gradient-to-br p-6", paletteFor(product), className)}>
      <Icon className={cn("h-1/3 w-1/3 max-h-24 max-w-24 opacity-80", iconClass)} strokeWidth={1.4} aria-hidden="true" />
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
