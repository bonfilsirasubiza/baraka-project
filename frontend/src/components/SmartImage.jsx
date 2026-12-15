import { useState } from "react";
import { cn } from "../lib/cn";

/**
 * Image with a gray skeleton while it loads, lazy loading by default,
 * object-cover inside a fixed-ratio box, and a fallback photo if the
 * main address fails. Calls onFinalError when every address failed,
 * so the caller can show its own designed tile instead.
 */
export default function SmartImage({ src, fallback, alt = "", eager = false, className, imgClassName, onFinalError }) {
  const sources = [src, fallback].filter(Boolean);
  const [stage, setStage] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const url = sources[Math.min(stage, sources.length - 1)];

  if (!url) return null;
  return (
    <span className={cn("relative block overflow-hidden bg-elevated", className)}>
      {!loaded && <span aria-hidden="true" className="skeleton absolute inset-0 rounded-none" />}
      <img
        src={url}
        alt={alt}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (stage < sources.length - 1) setStage(stage + 1);
          else onFinalError?.();
        }}
        className={cn("h-full w-full object-cover transition duration-500", loaded ? "opacity-100" : "opacity-0", imgClassName)}
      />
    </span>
  );
}
