import { useState } from "react";
import { cn } from "../lib/cn";

/**
 * 3D flip card for "Why choose Baraka".
 * Front is shown first. Tap, click, Enter or Space flips the card to show
 * the short detail on the back. Fully keyboard operable.
 */
export default function FlipCard({ front, back, label, className }) {
  const [flipped, setFlipped] = useState(false);
  const toggle = () => setFlipped((v) => !v);
  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={flipped}
      aria-label={label ? `${label}. ${flipped ? "Showing detail. Activate to show the front." : "Activate to show more detail."}` : undefined}
      onClick={toggle}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } }}
      className={cn("group cursor-pointer [perspective:1000px]", className)}
    >
      <div
        className={cn("relative h-full min-h-44 w-full transition-transform duration-500 [transform-style:preserve-3d]", flipped && "[transform:rotateY(180deg)]")}
      >
        <div className="absolute inset-0 flex flex-col rounded-card border border-line bg-card p-5 shadow-e1 transition-shadow duration-300 group-hover:shadow-depth2 [backface-visibility:hidden]" aria-hidden={flipped}>
          {front}
        </div>
        <div className="absolute inset-0 flex flex-col rounded-card border border-line bg-elevated p-5 shadow-depth1 [backface-visibility:hidden] [transform:rotateY(180deg)]" aria-hidden={!flipped}>
          {back}
        </div>
      </div>
    </div>
  );
}
