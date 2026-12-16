import { useId } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { api, errorText } from "../lib/api";
import { PHONE, words } from "../lib/format";
import { cn } from "../lib/cn";

function rule(f) {
  if (f.type === "checkbox") return z.boolean();
  let s = z.string().trim();
  if (f.required) s = s.min(1, `${f.label ?? words(f.name)} is required`);
  if (f.minLength) s = s.min(f.minLength, `At least ${f.minLength} characters`);
  const check = (test, message) => s.refine((v) => v === "" || test(v), message);
  if (f.type === "number") return check((v) => Number.isFinite(Number(v)) && Number(v) >= (f.min ?? 0), `Enter a number of at least ${f.min ?? 0}`);
  if (f.type === "email") return check((v) => /^\S+@\S+\.\S+$/.test(v), "Enter a valid email, for example you@example.com");
  if (f.type === "tel") return check((v) => PHONE.test(v), "Use the format +2507XXXXXXXX");
  if (f.type === "url") return check((v) => /^https?:\/\/\S+$/.test(v), "Enter a full link starting with http:// or https://");
  return s;
}
export const schemaFor = (fields) => z.object(Object.fromEntries(fields.map((f) => [f.name, rule(f)])));

function initial(f, v) {
  if (f.type === "checkbox") return Boolean(v ?? f.default ?? false);
  if (v == null) return f.default != null ? String(f.default) : "";
  if (f.type === "datetime-local") {
    const d = new Date(v);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }
  return String(v);
}
/** Converts form strings to the JSON types the API expects. */
export function toPayload(fields, values) {
  return Object.fromEntries(fields.map((f) => {
    const v = values[f.name];
    if (f.type === "checkbox") return [f.name, v];
    if (v === "") return [f.name, null];
    if (f.type === "number" || f.numeric) return [f.name, Number(v)];
    if (f.type === "datetime-local") return [f.name, new Date(v).toISOString()];
    return [f.name, v];
  }));
}

/** Schema-driven form shared by every screen. onSubmit receives typed values. */
export function Form({ fields, values = {}, onSubmit, submitLabel = "Save", action, footer, className }) {
  const uid = useId();
  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm({
    resolver: zodResolver(schemaFor(fields)),
    defaultValues: Object.fromEntries(fields.map((f) => [f.name, initial(f, values[f.name])])),
  });
  const upload = async (name, file) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error("Image must be 5 MB or smaller."); return; }
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { toast.error("Use a PNG, JPEG or WebP image."); return; }
    const body = new FormData();
    body.append("file", file);
    try {
      setValue(name, (await api.post("/admin/images", body)).data.url);
      toast.success("Image uploaded.");
    } catch (e) { toast.error(errorText(e)); }
  };
  const errorList = fields.filter((f) => errors[f.name]);

  return (
    <form noValidate className={cn("grid gap-4 sm:grid-cols-2", className)} onSubmit={handleSubmit((v) => onSubmit(toPayload(fields, v)), () => {
      requestAnimationFrame(() => document.querySelector('form [aria-invalid="true"]')?.focus());
    })}>
      {errorList.length > 1 && (
        <div role="alert" className="rounded-control border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger sm:col-span-2">
          <p className="font-bold">Please fix these fields:</p>
          <ul className="mt-1 list-inside list-disc">{errorList.map((f) => <li key={f.name}>{errors[f.name].message}</li>)}</ul>
        </div>
      )}
      {fields.map((f) => {
        const id = `${uid}-${f.name}`;
        const wide = f.type === "textarea" || f.wide;
        const err = errors[f.name];
        if (f.type === "checkbox") {
          return (
            <div key={f.name} className={cn("sm:col-span-2", !wide && "sm:col-span-2")}>
              <label htmlFor={id} className="flex items-start gap-2 text-sm text-ink"><input id={id} type="checkbox" className="mt-0.5 h-4 w-4 accent-brand" {...register(f.name)} /><span>{f.label ?? words(f.name)}</span></label>
              {err && <p role="alert" className="mt-1 text-xs text-danger">{err.message}</p>}
            </div>
          );
        }
        return (
          <div key={f.name} className={wide ? "sm:col-span-2" : ""}>
            <label htmlFor={id} className="label">{f.label ?? words(f.name)}{f.required && <span className="text-danger" aria-hidden="true"> *</span>}</label>
            {f.type === "textarea" ? <textarea id={id} rows={4} aria-invalid={!!err} aria-describedby={err ? `${id}-err` : undefined} placeholder={f.placeholder} className={cn("input", err && "border-danger focus:ring-danger/25")} {...register(f.name)} />
              : f.type === "select" ? (
                <select id={id} aria-invalid={!!err} className={cn("input", err && "border-danger")} {...register(f.name)}>
                  <option value="">Choose…</option>
                  {(f.options ?? []).map((o) => {
                    const value = o.value ?? o;
                    const label = o.label ?? words(o);
                    return <option key={value ?? "empty"} value={value}>{label}</option>;
                  })}
                </select>
              ) : f.type === "image" ? (
                <div className="space-y-2">
                  <input id={id} className="input" placeholder="Image URL" {...register(f.name)} />
                  <label className="btn-outline btn-sm cursor-pointer"><Upload className="h-3.5 w-3.5" />Upload image<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => upload(f.name, e.target.files[0])} /></label>
                  {watch(f.name) && <img src={watch(f.name)} alt="Selected image preview" className="h-20 rounded-control object-cover" />}
                </div>
              ) : <input id={id} className={cn("input", err && "border-danger focus:ring-danger/25")} aria-invalid={!!err} aria-describedby={err ? `${id}-err` : undefined} type={f.type === "password" ? "password" : f.type === "number" || f.type === "date" || f.type === "datetime-local" ? f.type : f.type === "email" ? "email" : "text"} inputMode={f.type === "number" ? "decimal" : f.type === "tel" ? "tel" : undefined} autoComplete={f.autoComplete ?? (f.type === "password" ? "current-password" : f.type === "email" ? "email" : undefined)} placeholder={f.placeholder} {...register(f.name)} />}
            {f.note && <p className="mt-1 text-xs text-ink-muted">{f.note}</p>}
            {err && <p id={`${id}-err`} role="alert" className="mt-1 text-xs font-medium text-danger">{err.message}</p>}
          </div>
        );
      })}
      <div className="space-y-2 sm:col-span-2">
        {action?.isError && <p role="alert" className="rounded-control bg-danger/10 px-3 py-2 text-sm text-danger">{errorText(action.error)}</p>}
        {action?.isSuccess && action.data?.message && <p role="status" className="rounded-control bg-success/10 px-3 py-2 text-sm text-success">{action.data.message}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn-primary" disabled={action?.isPending}>
            {action?.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}{action?.isPending ? "Saving…" : submitLabel}
          </button>
          {footer}
        </div>
      </div>
    </form>
  );
}
