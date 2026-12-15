import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, MapPin, PackageCheck, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useCalmMotion } from "../lib/theme";
import { cn } from "../lib/cn";
import { Form } from "../components/Form";
import { Logo } from "../components/Layout";

function Shell({ title, subtitle, children }) {
  const calm = useCalmMotion();
  return (
    <div className="mx-auto grid max-w-5xl overflow-hidden rounded-modal border border-line bg-card shadow-e2 md:grid-cols-[1fr_1.05fr]">
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-navy via-navy to-navy-800 p-8 text-white md:flex md:flex-col">
        <div aria-hidden="true" className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-brand/45 blur-3xl" />
        <div aria-hidden="true" className="absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-accent/30 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:32px_32px]" />
        <div className="relative"><Logo /></div>

        {/* Decorative illustration: a live order-tracking card drawn with CSS only. */}
        <div className={cn("relative mt-8", !calm && "animate-float")} aria-hidden="true">
          <div className="rounded-modal border border-white/15 bg-white/10 p-4 shadow-e3 backdrop-blur">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-xs font-bold"><PackageCheck className="h-4 w-4 text-accent" />Order on its way</span>
              <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[10px] font-bold text-accent">Live</span>
            </div>
            <div className="mt-4 flex items-center gap-1.5">
              {[0, 1, 2].map((i) => (
                <span key={i} className={cn("h-1.5 flex-1 rounded-full", i < 2 ? "bg-accent" : "bg-white/20")} />
              ))}
            </div>
            <div className="mt-3 flex justify-between text-[10px] font-semibold text-slate-300">
              <span className="text-accent">Confirmed</span><span className="text-accent">On the road</span><span>Delivered</span>
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-card bg-navy/60 px-3 py-2 text-xs">
              <Truck className="h-4 w-4 shrink-0 text-accent" />
              <span className="min-w-0 flex-1 truncate text-slate-200">Delivery across Rwanda</span>
              <span className="font-bold text-white">RWF 1,000</span>
            </div>
          </div>
          <div className="absolute -bottom-5 -right-3 flex items-center gap-2 rounded-card bg-card px-3 py-2 text-ink shadow-e3">
            <span className="grid h-8 w-8 place-items-center rounded-control bg-brand/10 text-brand"><ShieldCheck className="h-4 w-4" /></span>
            <span className="text-2xs font-bold leading-tight">Warranty<br />and invoices</span>
          </div>
          <div className="absolute -left-3 -top-4 flex items-center gap-1.5 rounded-full border border-white/15 bg-navy px-3 py-1.5 text-2xs font-bold text-white shadow-e2">
            <MapPin className="h-3.5 w-3.5 text-accent" />Delivery across Rwanda
          </div>
        </div>

        <div className="relative mt-auto space-y-3 pt-10">
          <h2 className="text-2xl font-extrabold leading-tight">Your BARAKA account, one place for everything.</h2>
          <ul className="space-y-2 text-sm text-slate-300">
            <li className="flex items-center gap-2"><Truck className="h-4 w-4 shrink-0 text-accent" />Track orders and deliveries in real time</li>
            <li className="flex items-center gap-2"><Sparkles className="h-4 w-4 shrink-0 text-accent" />Request digital services and follow progress</li>
            <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-accent" />Warranty, support tickets and invoices</li>
          </ul>
        </div>
      </aside>
      <div className="p-6 sm:p-8">
        <div className="mb-5 md:hidden"><Logo light={false} /></div>
        <h1 className="h1">{title}</h1>
        {subtitle && <p className="mb-4 mt-1 text-sm text-ink-muted">{subtitle}</p>}
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

const email = { name: "email", type: "email", required: true, wide: true, autoComplete: "email" };
const password = { name: "password", type: "password", required: true, minLength: 8, wide: true };

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const from = useLocation().state?.from ?? "/";
  const m = useMutation({ mutationFn: (v) => login(v.email, v.password), onSuccess: () => navigate(from, { replace: true }) });
  return (
    <Shell title="Welcome back" subtitle="Sign in to manage orders, wishlist and service requests.">
      <Form action={m} submitLabel="Sign in" onSubmit={(v) => m.mutate(v)} className="sm:grid-cols-1" fields={[email, { ...password, minLength: undefined, label: "Password" }]} />
      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <Link className="link" to="/register">Create an account</Link>
        <Link className="link" to="/forgot">Forgot password?</Link>
      </p>
    </Shell>
  );
}

export function Register() {
  const m = useMutation({ mutationFn: (v) => api.post("/auth/register", v) });
  return (
    <Shell title="Create your account" subtitle="It takes less than a minute.">
      {m.isSuccess ? (
        <div className="rounded-card border border-success/30 bg-success/10 p-4 text-sm">
          <p className="flex items-center gap-2 font-bold text-success"><CheckCircle2 className="h-5 w-5" />Account created</p>
          <p className="mt-1">Check your email for the verification link, then sign in.</p>
          <Link to="/login" className="btn-primary btn-sm mt-3">Continue to sign in</Link>
        </div>
      ) : (
        <Form action={m} submitLabel="Create account" onSubmit={(v) => m.mutate(v)} fields={[
          { name: "fullName", required: true, wide: true, autoComplete: "name" }, email,
          { name: "phone", type: "tel", wide: true, label: "Phone (+2507XXXXXXXX)", autoComplete: "tel" }, password,
          { name: "marketingConsent", type: "checkbox", label: "Send me offers (optional)" },
        ]} />
      )}
    </Shell>
  );
}

export function Forgot() {
  const m = useMutation({ mutationFn: (v) => api.post("/auth/forgot-password", v) });
  return (
    <Shell title="Reset password" subtitle="We will email you a secure link.">
      {m.isSuccess ? <p className="rounded-control bg-success/10 p-3 text-sm text-success">If this email exists, a reset link is on its way.</p>
        : <Form action={m} submitLabel="Send reset link" onSubmit={(v) => m.mutate(v)} className="sm:grid-cols-1" fields={[email]} />}
      <p className="mt-4 text-sm"><Link className="link" to="/login">Back to sign in</Link></p>
    </Shell>
  );
}

export function Reset() {
  const [p] = useSearchParams();
  const m = useMutation({ mutationFn: (v) => api.post("/auth/reset-password", { ...v, token: p.get("token") }) });
  return (
    <Shell title="Choose a new password" subtitle="Use at least 8 characters.">
      {m.isSuccess ? <div className="space-y-3"><p className="rounded-control bg-success/10 p-3 text-sm text-success">Password changed. You can sign in now.</p><Link className="btn-primary" to="/login">Sign in</Link></div>
        : <Form action={m} submitLabel="Change password" onSubmit={(v) => m.mutate(v)} className="sm:grid-cols-1" fields={[password]} />}
    </Shell>
  );
}

export function Verify() {
  const [p] = useSearchParams();
  const m = useMutation({ mutationFn: () => api.post("/auth/verify-email", { token: p.get("token") }) });
  return (
    <Shell title="Verify email" subtitle="Confirm your email address to finish setting up your account.">
      {m.isSuccess ? <div className="space-y-3"><p className="rounded-control bg-success/10 p-3 text-sm text-success">Email verified.</p><Link className="btn-primary" to="/login">Sign in</Link></div> : (
        <Form action={m} submitLabel="Verify my email" onSubmit={() => m.mutate()} fields={[]} />
      )}
    </Shell>
  );
}
