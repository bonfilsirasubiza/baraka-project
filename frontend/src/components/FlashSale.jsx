import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Zap } from "lucide-react";
import { promoText } from "../lib/format";
import { cn } from "../lib/cn";

/** Milliseconds left until `to`, refreshed every second. Returns 0 when the date is missing or past. */
function useRemaining(to) {
  const target = to ? new Date(to).getTime() : NaN;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (Number.isNaN(target) || target <= Date.now()) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [target]);
  return Number.isNaN(target) ? 0 : Math.max(0, target - now);
}

/** Live countdown for a real promotion end date. Renders nothing when there is no future end date. */
export function Countdown({ to, onDark = false, className }) {
  const left = useRemaining(to);
  if (left <= 0) return null;
  const total = Math.floor(left / 1000);
  const parts = [
    [Math.floor(total / 86400), "days"],
    [Math.floor((total % 86400) / 3600), "hrs"],
    [Math.floor((total % 3600) / 60), "min"],
    [total % 60, "sec"],
  ];
  return (
    <span role="timer" aria-label={`Offer ends in ${parts[0][0]} days ${parts[1][0]} hours ${parts[2][0]} minutes`}
      className={cn("inline-flex items-center gap-1.5", className)}>
      {parts.map(([value, label]) => (
        <span key={label} className={cn("flex min-w-[2.6rem] flex-col items-center rounded-control px-1.5 py-1 leading-none", onDark ? "bg-white/15 text-white" : "bg-ink text-white")}>
          <b className="text-sm font-extrabold tabular-nums">{String(value).padStart(2, "0")}</b>
          <small className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-white/70">{label}</small>
        </span>
      ))}
    </span>
  );
}

/** Automatic promotions that are live now, soonest ending first. */
export function livePromotions(campaigns) {
  const now = Date.now();
  return (campaigns ?? []).filter((c) => c && (!c.startsAt || new Date(c.startsAt).getTime() <= now) && (!c.endsAt || new Date(c.endsAt).getTime() > now));
}

/** Timed automatic promotions that are live now, soonest ending first. */
export function timedPromotions(campaigns) {
  return livePromotions(campaigns).filter((c) => c.endsAt).sort((a, b) => new Date(a.endsAt) - new Date(b.endsAt));
}

/* Calm limited-time offer strip (white/gray). Hidden when no timed offer is live. */
export function FlashSaleStrip({ campaigns, className }) {
  const timed = timedPromotions(campaigns);
  if (timed.length === 0) return null;
  const [first, ...rest] = timed;
  return (
    <section aria-label="Limited-time offers" className={cn("rounded-modal border border-line bg-elevated p-5 shadow-e1 sm:p-6", className)}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-2.5 py-1 text-2xs font-bold uppercase tracking-wider text-ink-muted">
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />Limited-time offer
          </p>
          <h2 className="mt-2 text-xl font-extrabold leading-tight sm:text-2xl">{first.name}</h2>
          <p className="mt-1 max-w-xl text-sm text-ink-muted">{promoText(first)}. It is applied automatically at checkout while the offer lasts.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <p className="mb-1.5 text-2xs font-bold uppercase tracking-wider text-ink-muted">Ends in</p>
            <Countdown to={first.endsAt} />
          </div>
          <Link to="/promotions" className="btn-primary">Shop the sale <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </div>
      </div>
      {rest.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-3 text-xs text-ink-muted">
          {rest.slice(0, 3).map((c) => <li key={c.id}><b className="text-ink">{c.name}</b> · {promoText(c)}</li>)}
        </ul>
      )}
    </section>
  );
}
