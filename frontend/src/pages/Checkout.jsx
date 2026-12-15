import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, ArrowRight, Bookmark, Check, Loader2, Package, ShieldCheck, ShoppingBag, Store, Trash2, Truck } from "lucide-react";
import { errorText, useApi, useAction } from "../lib/api";
import { orderApi } from "../services";
import { money, words, PHONE } from "../lib/format";
import { cart, useCart } from "../lib/cart";
import { useAuth } from "../lib/auth";
import { provinces, districtsOf, sectorsOf, provinceOfDistrict } from "../lib/rwanda";
import { cn } from "../lib/cn";
import { Empty, Stepper } from "../components/ui";
import { ProductImage } from "../components/ProductImage";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import TiltCard from "../components/TiltCard";

export function Cart() {
  const { items, saved, total, count } = useCart();
  const reduce = useReducedMotion();
  if (!items.length && !saved.length) {
    return <><Empty icon={ShoppingBag} message="Your cart is empty. Find something you like in the shop." action={<Link className="btn-primary btn-sm" to="/shop">Browse products</Link>} /></>;
  }
  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <div><h1 className="h1">Your cart</h1><p className="mt-1 text-sm text-ink-muted">{count} item{count === 1 ? "" : "s"} in your cart</p></div>
        <Link to="/shop" className="btn-outline btn-sm"><ArrowLeft className="h-4 w-4" />Continue shopping</Link>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-3">
          {items.length === 0 ? <Empty message="Your cart is empty." /> : <AnimatePresence initial={false}>{items.map((i) => (
            <motion.article layout key={i.productId} initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0, height: 0, marginBottom: 0 }} transition={{ type: "spring", stiffness: 320, damping: 28 }} className="card-flat flex gap-4 p-3.5 hover:shadow-depth2">
              <Link to={`/product/${i.productId}`} className="h-20 w-20 shrink-0 overflow-hidden rounded-control bg-elevated"><ProductImage product={{ name: i.name, category: i.category, imageUrl: i.image }} /></Link>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link to={`/product/${i.productId}`} className="line-clamp-2 text-sm font-bold hover:text-brand">{i.name}</Link>
                    <p className="mt-0.5 text-xs text-ink-muted">{money(i.price)} each{i.max ? ` · ${i.max} available` : ""}</p>
                  </div>
                  <strong className="shrink-0 text-sm tabular-nums">{money(i.price * i.quantity)}</strong>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <div className="flex items-center rounded-control border border-line">
                    <button type="button" className="btn-icon h-8 w-8" aria-label={`Decrease quantity for ${i.name}`} onClick={() => cart.setQuantity(i.productId, i.quantity - 1)}>−</button>
                    <span className="w-8 text-center text-sm font-bold tabular-nums" aria-live="polite"><motion.span key={i.quantity} initial={reduce ? false : { y: 6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="inline-block">{i.quantity}</motion.span></span>
                    <button type="button" className="btn-icon h-8 w-8" aria-label={`Increase quantity for ${i.name}`} onClick={() => { const changed = i.quantity >= i.max; cart.setQuantity(i.productId, i.quantity + 1); if (changed) return; }} disabled={i.quantity >= i.max}>+</button>
                  </div>
                  <button type="button" className="flex items-center gap-1 text-xs font-semibold text-ink-muted hover:text-brand" onClick={() => cart.moveToSaved(i.productId)}><Bookmark className="h-3.5 w-3.5" />Save for later</button>
                  <button type="button" className="flex items-center gap-1 text-xs font-semibold text-danger hover:underline" onClick={() => cart.remove(i.productId)}><Trash2 className="h-3.5 w-3.5" />Remove</button>
                </div>
              </div>
            </motion.article>
          ))}</AnimatePresence>}

          {saved.length > 0 && (
            <section className="pt-3">
              <h2 className="mb-2 text-sm font-bold">Saved for later ({saved.length})</h2>
              <ul className="space-y-2">
                {saved.map((i) => (
                  <li key={i.productId} className="card-flat flex items-center gap-3 p-2.5 text-sm">
                    <span className="h-12 w-12 shrink-0 overflow-hidden rounded-control bg-elevated"><ProductImage product={{ name: i.name, category: i.category, imageUrl: i.image }} /></span>
                    <span className="min-w-0 flex-1 truncate font-semibold">{i.name}</span>
                    <span className="text-xs font-bold">{money(i.price)}</span>
                    <button type="button" className="btn-outline btn-sm" onClick={() => cart.restore(i.productId)}>Move to cart</button>
                    <button type="button" className="btn-icon h-8 w-8 text-danger" aria-label={`Remove ${i.name} from saved`} onClick={() => cart.removeSaved(i.productId)}><Trash2 className="h-3.5 w-3.5" /></button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <TiltCard max={4} className="rounded-card lg:sticky lg:top-36">
        <aside className="card-flat h-fit shadow-depth1">
          <h2 className="mb-3 text-base font-bold">Order summary</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-ink-muted">Items subtotal</dt><dd className="font-semibold">{money(total)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-muted">Delivery</dt><dd className="text-ink-muted">At checkout</dd></div>
            <div className="flex justify-between"><dt className="text-ink-muted">Discounts</dt><dd className="text-ink-muted">At checkout</dd></div>
            <div className="flex justify-between border-t border-line pt-2 text-base"><dt className="font-bold">Estimated total</dt><dd className="font-extrabold tabular-nums">{money(total)}</dd></div>
          </dl>
          <p className="mt-2 text-2xs text-ink-muted">Final prices, discounts, delivery fees and tax are calculated by the store when you place the order.</p>
          <Link to="/checkout" className={cn("btn-primary mt-4 w-full", !items.length && "pointer-events-none opacity-50")}>Proceed to checkout <ArrowRight className="h-4 w-4" /></Link>
          <Link to="/shop" className="btn-ghost btn-sm mt-2 w-full">Continue shopping</Link>
        </aside>
        </TiltCard>
      </div>
    </>
  );
}

const baseSchema = z.object({
  contactName: z.string().trim().min(2, "Enter your full name"),
  contactPhone: z.string().trim().regex(PHONE, "Use the format +2507XXXXXXXX"),
  zoneId: z.string(),
  province: z.string(),
  district: z.string(),
  sector: z.string(),
  address: z.string(),
  paymentMethod: z.string().min(1, "Choose a payment method"),
  coupon: z.string(),
  terms: z.boolean().refine((v) => v === true, "Please accept the terms and conditions"),
});

const fieldError = (err) => err && <p role="alert" className="mt-1 text-xs font-medium text-danger">{err.message}</p>;

export function Checkout() {
  const { items, total } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const store = useApi("/public/store");
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const key = useRef(crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`);
  const steps = ["Contact", "Delivery", "Payment", "Review"];

  const defaults = useMemo(() => {
    const d = user?.district ?? "";
    const prov = provinceOfDistrict(d);
    return { contactName: user?.fullName ?? "", contactPhone: user?.phone ?? "", zoneId: "", province: prov, district: prov ? d : "", sector: "", address: "", paymentMethod: "", coupon: "", terms: false };
  }, [user]);

  const { register, watch, setValue, trigger, getValues, formState: { errors } } = useForm({ resolver: zodResolver(baseSchema), defaultValues: defaults, mode: "onTouched" });
  const zoneId = watch("zoneId");
  const province = watch("province");
  const district = watch("district");
  const sector = watch("sector");
  const zone = store.data?.zones?.find((z) => String(z.id) === zoneId);
  const isPickup = zoneId === "";
  const methods = useMemo(() => [
    ...(isPickup ? [["CASH", "Cash at the store"], ["MTN_MOMO", "MTN Mobile Money"], ["AIRTEL_MONEY", "Airtel Money"], ["BANK_TRANSFER", "Bank transfer"]] : []),
    ...(!isPickup ? [["MTN_MOMO", "MTN Mobile Money"], ["AIRTEL_MONEY", "Airtel Money"], ["BANK_TRANSFER", "Bank transfer"], ...(zone?.codAllowed ? [["COD", "Cash on delivery"]] : [])] : []),
  ], [isPickup, zone]);

  useEffect(() => { if (user) { setValue("contactName", getValues("contactName") || user.fullName || ""); setValue("contactPhone", getValues("contactPhone") || user.phone || ""); } }, [user, setValue, getValues]);
  useEffect(() => { if (step === 2 && !getValues("paymentMethod") && methods.length) setValue("paymentMethod", methods[0][0]); }, [step, methods, setValue, getValues]);

  const place = useAction(
    (body) => orderApi.checkout(body, key.current),
    (r) => { cart.clear(); navigate(`/orders/${r.data.id}?new=1`); },
  );

  if (!store.isPending && store.isError) return <div className="card mx-auto max-w-md text-center text-sm"><p className="mb-3">{errorText(store.error)}</p><button type="button" className="btn-outline btn-sm" onClick={store.refetch}>Try again</button></div>;

  if (!items.length) {
    return (
      <>
        <Empty icon={ShoppingBag} message="There is nothing to check out." action={<Link className="btn-primary btn-sm" to="/shop">Browse products</Link>} />
      </>
    );
  }

  const next = async () => {
    const names = [["contactName", "contactPhone"], ["zoneId", "province", "district", "sector", "address"], ["paymentMethod"], ["terms"]][step];
    const ok = await trigger(names);
    if (!ok) return;
    if (step === 1 && !isPickup && (!province || !district || !sector || !getValues("address").trim())) return;
    if (step < 3) { setDir(1); setStep(step + 1); }
  };

  const submit = () => {
    const v = getValues();
    const fullAddress = zone ? [v.address.trim(), `${v.sector} sector`, `${v.district} district`, `${v.province} province`].filter(Boolean).join(", ") : null;
    place.mutate({
      contactName: v.contactName.trim(), contactPhone: v.contactPhone.trim(), paymentMethod: v.paymentMethod,
      zoneId: zone ? Number(zone.id) : null, address: fullAddress, coupon: v.coupon.trim() || null,
      items: items.map(({ productId, quantity }) => ({ productId, quantity })),
    });
  };

  const deliveryFee = zone && !(zone.freeOver != null && total >= zone.freeOver) ? Number(zone.fee) : 0;
  const missingAddress = !isPickup && step === 1 && !errors.address && (!province || !district || !sector || !watch("address")?.trim());

  return (
    <>
      <div className="mb-5">
        <h1 className="h1">Checkout</h1>
        <p className="mt-1 text-sm text-ink-muted">Secure order. Stock and prices are confirmed when you submit.</p>
      </div>
      <div className="mb-5"><Stepper steps={steps} current={step} /></div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="card-flat">
          <form onSubmit={(e) => e.preventDefault()} noValidate>
            <AnimatePresence mode="wait" initial={false} custom={dir}>
              <motion.div key={step} role="tabpanel" aria-label={`${steps[step]} step`} initial={{ opacity: 0, x: dir * 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -16 }} transition={{ duration: 0.25, ease: "easeOut" }}>
            {step === 0 && (
              <div className="space-y-4">
                <h2 className="h2">1. Contact information</h2>
                <div>
                  <label htmlFor="contactName" className="label">Full name <span className="text-danger">*</span></label>
                  <input id="contactName" autoComplete="name" className={cn("input", errors.contactName && "border-danger")} {...register("contactName")} />
                  {fieldError(errors.contactName)}
                </div>
                <div>
                  <label htmlFor="contactPhone" className="label">Phone number <span className="text-danger">*</span></label>
                  <input id="contactPhone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+2507XXXXXXXX" className={cn("input", errors.contactPhone && "border-danger")} {...register("contactPhone")} />
                  {fieldError(errors.contactPhone)}
                  <p className="mt-1 text-xs text-ink-muted">We use this number to coordinate delivery.</p>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <h2 className="h2">2. Delivery</h2>
                <div>
                  <label htmlFor="zoneId" className="label">How do you want to receive your order?</label>
                  <select id="zoneId" className="input" {...register("zoneId")}>
                    <option value="">Pick up at the store (free)</option>
                    {(store.data?.zones ?? []).map((z) => <option key={z.id} value={String(z.id)}>{z.name} — {money(z.fee)}{z.freeOver != null ? ` · free over ${money(z.freeOver)}` : ""} · {z.etaDays} day(s)</option>)}
                  </select>
                </div>
                {!isPickup && (
                  <>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label htmlFor="province" className="label">Province <span className="text-danger">*</span></label>
                        <select id="province" className="input" {...register("province")} onChange={(e) => { setValue("province", e.target.value); setValue("district", ""); setValue("sector", ""); }}>
                          <option value="">Choose…</option>
                          {provinces.map((p) => <option key={p} value={p}>{p}</option>)}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="district" className="label">District <span className="text-danger">*</span></label>
                        <select id="district" className="input" disabled={!province} {...register("district")} onChange={(e) => { setValue("district", e.target.value); setValue("sector", ""); }}>
                          <option value="">{province ? "Choose…" : "Pick a province first"}</option>
                          {districtsOf(province).map((d) => <option key={d} value={d}>{d}</option>)}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="sector" className="label">Sector <span className="text-danger">*</span></label>
                        <select id="sector" className="input" disabled={!district} {...register("sector")}>
                          <option value="">{district ? "Choose…" : "Pick a district first"}</option>
                          {sectorsOf(province, district).map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="address" className="label">Address details <span className="text-danger">*</span></label>
                      <textarea id="address" rows={3} className={cn("input", errors.address && "border-danger")} placeholder="Cell, street, house number or a nearby landmark" {...register("address")} />
                      {fieldError(errors.address)}
                    </div>
                    {missingAddress && <p role="alert" className="text-xs font-medium text-danger">Choose your province, district, sector and enter your address details.</p>}
                    {zone && (
                      <p className="flex items-start gap-2 rounded-control bg-elevated px-3 py-2 text-xs text-ink-muted">
                        <Truck className="mt-0.5 h-4 w-4 shrink-0 text-brand" />Delivery to {zone.name} costs {money(zone.fee)}{zone.freeOver != null && total >= zone.freeOver ? " (free for this order)" : ""}. Estimated time: about {zone.etaDays} day(s).{zone.codAllowed ? " Cash on delivery is available." : ""}
                      </p>
                    )}
                  </>
                )}
                {isPickup && <p className="flex items-start gap-2 rounded-control bg-elevated px-3 py-2 text-xs text-ink-muted"><Store className="mt-0.5 h-4 w-4 shrink-0 text-brand" />Pick up at our store. We will tell you when the order is ready.</p>}
              </div>
            )}

            {step === 2 && (
              <div className="space-y-3">
                <h2 className="h2">3. Payment method</h2>
                <p className="text-xs text-ink-muted">Supported methods depend on your delivery choice.</p>
                <div className="grid gap-2">
                  {methods.map(([value, label]) => (
                    <label key={value} className={cn("flex cursor-pointer items-center gap-3 rounded-card border p-3 text-sm transition", watch("paymentMethod") === value ? "border-brand bg-brand/5" : "border-line hover:border-brand/40")}>
                      <input type="radio" value={value} className="accent-brand" {...register("paymentMethod")} />
                      <span className="font-semibold">{label}</span>
                      {value === "COD" && <span className="ml-auto text-2xs text-ink-muted">Pay the rider on arrival</span>}
                      {value === "BANK_TRANSFER" && <span className="ml-auto text-2xs text-ink-muted">Store confirms after payment</span>}
                    </label>
                  ))}
                </div>
                {fieldError(errors.paymentMethod)}
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <h2 className="h2">4. Review and confirm</h2>
                <dl className="grid gap-2 rounded-card bg-elevated p-3 text-sm sm:grid-cols-2">
                  <div><dt className="text-xs text-ink-muted">Contact</dt><dd className="font-semibold">{watch("contactName")} · {watch("contactPhone")}</dd></div>
                  <div><dt className="text-xs text-ink-muted">Payment</dt><dd className="font-semibold">{words(watch("paymentMethod"))}</dd></div>
                  <div className="sm:col-span-2"><dt className="text-xs text-ink-muted">Delivery</dt><dd className="font-semibold">{zone ? `${watch("address")}, ${watch("sector")} sector, ${watch("district")} district, ${watch("province")} province (${zone.name})` : "Pick up at the store"}</dd></div>
                </dl>
                <ul className="divide-y divide-line rounded-card border border-line">
                  {items.map((i) => (
                    <li key={i.productId} className="flex items-center gap-3 p-3 text-sm">
                      <span className="h-11 w-11 shrink-0 overflow-hidden rounded-control bg-elevated"><ProductImage product={{ name: i.name, category: i.category, imageUrl: i.image }} /></span>
                      <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{i.name}</span><span className="text-xs text-ink-muted">{i.quantity} × {money(i.price)}</span></span>
                      <strong>{money(i.price * i.quantity)}</strong>
                    </li>
                  ))}
                </ul>
                <div>
                  <label htmlFor="coupon" className="label">Coupon code (optional)</label>
                  <input id="coupon" className="input" placeholder="Enter code" {...register("coupon")} />
                  <p className="mt-1 text-2xs text-ink-muted">The store checks the code and recalculates your total when you submit.</p>
                </div>
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand" {...register("terms")} />
                  <span>I confirm my contact and delivery details and accept the <Link to="/support#terms" className="link">terms and conditions</Link>.</span>
                </label>
                {fieldError(errors.terms)}
                {place.isError && <p role="alert" className="rounded-control bg-danger/10 px-3 py-2 text-sm text-danger">{errorText(place.error)}</p>}
                <p className="text-2xs text-ink-muted">If a price or stock changed since you added an item, the store will report it here and you can review again before retrying.</p>
              </div>
            )}

              </motion.div>
            </AnimatePresence>
            <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-4">
              {step > 0 ? <button type="button" className="btn-outline" onClick={() => { setDir(-1); setStep(step - 1); }}><ArrowLeft className="h-4 w-4" />Back</button> : <Link to="/cart" className="btn-ghost btn-sm"><ArrowLeft className="h-4 w-4" />Back to cart</Link>}
              {step < 3 ? (
                <button type="button" className="btn-primary" onClick={next}>Continue <ArrowRight className="h-4 w-4" /></button>
              ) : (
                <button type="button" className="btn-primary" disabled={place.isPending} onClick={submit}>
                  {place.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}{place.isPending ? "Placing order…" : `Place order · ${money(total + deliveryFee)}`}
                </button>
              )}
            </div>
          </form>
        </div>

        <aside className="card-flat h-fit lg:sticky lg:top-36">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><Package className="h-4 w-4 text-brand" />Order summary</h2>
          <ul className="max-h-64 space-y-2 overflow-y-auto text-sm">
            {items.map((i) => <li key={i.productId} className="flex justify-between gap-2"><span className="min-w-0 truncate text-ink-muted">{i.quantity} × {i.name}</span><span className="shrink-0 font-semibold">{money(i.price * i.quantity)}</span></li>)}
          </ul>
          <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
            <div className="flex justify-between"><dt className="text-ink-muted">Subtotal</dt><dd>{money(total)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-muted">Delivery{zone ? ` (${zone.name})` : ""}</dt><dd>{zone ? money(deliveryFee) : "Free pickup"}</dd></div>
            <div className="flex justify-between text-base font-extrabold"><dt>Estimated total</dt><dd>{money(total + deliveryFee)}</dd></div>
          </dl>
          <p className="mt-2 flex items-start gap-1.5 text-2xs text-ink-muted"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />Amounts are recalculated by the store at submission, including any coupon.</p>
        </aside>
      </div>
    </>
  );
}

