import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Form } from "../components/Form";

const Box = ({ title, children }) => <div className="card mx-auto max-w-md"><h1 className="h1 mb-3">{title}</h1>{children}</div>;
const email = { name: "email", type: "email", required: true, wide: true };
const password = { name: "password", type: "password", required: true, minLength: 8, wide: true };

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const from = useLocation().state?.from ?? "/";
  const m = useMutation({ mutationFn: (v) => login(v.email, v.password), onSuccess: () => navigate(from, { replace: true }) });
  return (
    <Box title="Sign in">
      <Form action={m} submitLabel="Sign in" onSubmit={(v) => m.mutate(v)} fields={[email, { ...password, minLength: undefined }]} />
      <p className="mt-3 text-sm"><Link className="text-brand" to="/register">Create an account</Link> - <Link className="text-brand" to="/forgot">Forgot password?</Link></p>
    </Box>
  );
}
export function Register() {
  const m = useMutation({ mutationFn: (v) => api.post("/auth/register", v) });
  return (
    <Box title="Create your account">
      <Form action={m} submitLabel="Register" onSubmit={(v) => m.mutate(v)} fields={[{ name: "fullName", required: true, wide: true }, email, { name: "phone", type: "tel", wide: true, label: "Phone (+2507...)" }, password, { name: "marketingConsent", type: "checkbox", label: "Send me offers (optional)" }]} />
      {m.isSuccess && <p className="mt-2 text-sm"><Link className="text-brand" to="/login">Continue to sign in</Link></p>}
    </Box>
  );
}
export function Forgot() {
  const m = useMutation({ mutationFn: (v) => api.post("/auth/forgot-password", v) });
  return <Box title="Reset password"><Form action={m} submitLabel="Send reset link" onSubmit={(v) => m.mutate(v)} fields={[email]} /></Box>;
}
export function Reset() {
  const [p] = useSearchParams();
  const m = useMutation({ mutationFn: (v) => api.post("/auth/reset-password", { ...v, token: p.get("token") }) });
  return <Box title="Choose a new password"><Form action={m} onSubmit={(v) => m.mutate(v)} fields={[password]} />{m.isSuccess && <Link className="text-brand" to="/login">Sign in</Link>}</Box>;
}
export function Verify() {
  const [p] = useSearchParams();
  const m = useMutation({ mutationFn: () => api.post("/auth/verify-email", { token: p.get("token") }) });
  return <Box title="Verify email"><Form action={m} submitLabel="Verify my email" onSubmit={() => m.mutate()} fields={[]} /></Box>;
}
