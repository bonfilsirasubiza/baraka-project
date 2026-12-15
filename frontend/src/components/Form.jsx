import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { api, errorText } from "../lib/api";
import { PHONE, words } from "../lib/format";

function rule(f) {
  if (f.type === "checkbox") return z.boolean();
  let s = z.string().trim();
  if (f.required) s = s.min(1, "Required");
  if (f.minLength) s = s.min(f.minLength, `At least ${f.minLength} characters`);
  const check = (test, message) => s.refine((v) => v === "" || test(v), message);
  if (f.type === "number") return check((v) => Number.isFinite(Number(v)) && Number(v) >= (f.min ?? 0), `Enter a number of at least ${f.min ?? 0}`);
  if (f.type === "email") return check((v) => /^\S+@\S+\.\S+$/.test(v), "Enter a valid email");
  if (f.type === "tel") return check((v) => PHONE.test(v), "Use the format +2507XXXXXXXX");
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
export function Form({ fields, values = {}, onSubmit, submitLabel = "Save", action }) {
  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm({
    resolver: zodResolver(schemaFor(fields)),
    defaultValues: Object.fromEntries(fields.map((f) => [f.name, initial(f, values[f.name])])),
  });
  const upload = async (name, file) => {
    if (!file) return;
    const body = new FormData();
    body.append("file", file);
    try { setValue(name, (await api.post("/admin/images", body)).data.url); } catch (e) { window.alert(errorText(e)); }
  };
  return (
    <form noValidate className="grid gap-3 sm:grid-cols-2" onSubmit={handleSubmit((v) => onSubmit(toPayload(fields, v)))}>
      {fields.map((f) => {
        const id = `f-${f.name}`;
        const wide = f.type === "textarea" || f.wide;
        return (
          <div key={f.name} className={wide ? "sm:col-span-2" : ""}>
            {f.type === "checkbox" ? (
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...register(f.name)} /> {f.label ?? words(f.name)}</label>
            ) : (
              <>
                <label htmlFor={id} className="label">{f.label ?? words(f.name)}{f.required && " *"}</label>
                {f.type === "textarea" ? <textarea id={id} rows={4} className="input" {...register(f.name)} />
                  : f.type === "select" ? (
                    <select id={id} className="input" {...register(f.name)}>
                      <option value="">Choose...</option>
                      {(f.options ?? []).map((o) => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? words(o)}</option>)}
                    </select>
                  ) : f.type === "image" ? (
                    <div className="space-y-1">
                      <input id={id} className="input" placeholder="Image URL" {...register(f.name)} />
                      <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Upload image" className="text-xs" onChange={(e) => upload(f.name, e.target.files[0])} />
                      {watch(f.name) && <img src={watch(f.name)} alt="" className="h-16 rounded object-cover" />}
                    </div>
                  ) : <input id={id} className="input" type={["number", "tel"].includes(f.type) ? "text" : f.type ?? "text"} inputMode={f.type === "number" ? "decimal" : undefined} {...register(f.name)} />}
              </>
            )}
            {errors[f.name] && <p role="alert" className="mt-1 text-xs text-red-700">{errors[f.name].message}</p>}
          </div>
        );
      })}
      <div className="space-y-2 sm:col-span-2">
        {action?.isError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errorText(action.error)}</p>}
        {action?.isSuccess && action.data?.message && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{action.data.message}</p>}
        <button className="btn-primary" disabled={action?.isPending}>{action?.isPending ? "Saving..." : submitLabel}</button>
      </div>
    </form>
  );
}
