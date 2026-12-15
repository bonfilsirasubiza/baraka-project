import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Form } from "../components/Form";
import { Logo } from "../components/Layout";

function Shell({ title, subtitle, children }) {
  return (
    <div className="mx-auto grid max-w-5xl overflow-hidden rounded-modal border border-line bg-card shadow-e2 md:grid-cols-[1fr_1.05fr]">
      <aside className="relative hidden overflow-hidden bg-navy p-8 text-white md:flex md:flex-col">
        <div aria-hidden="true" className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-brand/40 blur-3xl" />
        <div aria-hidden="true" className="absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-accent/30 blur-3xl" />
        <div className="relative"><Logo /></div>
        <div className="relative mt-auto space-y-5">
          <h2 className="text-2xl font-extrabold leading-tight">Your BARAKA account, one place for everything.</h2>
          <ul className="space-y-2.5 text-sm text-slate-300">
            <li className="flex items-center gap-2"><Truck className="h-4 w-4 text-accent" />Track orders and deliveries in real time</li>
            <li className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-accent" />Request digital services and follow progress</li>
            <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-accent" />Warranty, support tickets and invoices</li>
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
