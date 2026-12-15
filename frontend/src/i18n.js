import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import rw from "./locales/rw.json";

const saved = (() => { try { return localStorage.getItem("baraka.lang"); } catch { return null; } })();

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, rw: { translation: rw } },
  lng: ["en", "rw"].includes(saved) ? saved : "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});
i18n.on("languageChanged", (lng) => { try { localStorage.setItem("baraka.lang", lng); } catch { /* ignore */ } });
export default i18n;
