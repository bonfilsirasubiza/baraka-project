import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const KEY = "baraka.theme";
const ThemeContext = createContext(null);

function read() {
  try {
    const v = localStorage.getItem(KEY);
    return ["light", "dark", "system"].includes(v) ? v : "system";
  } catch {
    return "system";
  }
}
function apply(pref) {
  const dark = pref === "dark" || (pref === "system" && window.matchMedia?.("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.classList.toggle("dark", dark);
}

/** Theme preference (light, dark or system), saved in localStorage. */
export function ThemeProvider({ children }) {
  const [preference, setPreference] = useState(read);

  useEffect(() => {
    apply(preference);
    if (preference !== "system") return;
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const onChange = () => apply("system");
    mq?.addEventListener("change", onChange);
    return () => mq?.removeEventListener("change", onChange);
  }, [preference]);

  const set = useCallback((next) => {
    setPreference(next);
    try { localStorage.setItem(KEY, next); } catch { /* private mode */ }
  }, []);

  const value = useMemo(() => ({ preference, setPreference: set }), [preference, set]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext) ?? { preference: "light", setPreference: () => {} };
}

/** True when the user asked for less motion or the device is small (3D tilt off). */
export function useCalmMotion() {
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const fine = window.matchMedia?.("(pointer: fine)");
    const update = () => setCalm(Boolean(mq?.matches || !fine?.matches || window.innerWidth < 1024));
    update();
    mq?.addEventListener("change", update);
    window.addEventListener("resize", update);
    return () => { mq?.removeEventListener("change", update); window.removeEventListener("resize", update); };
  }, []);
  return calm;
}
