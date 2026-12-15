/**
 * BARAKA RWANDA design tokens. Every colour reads a CSS variable from
 * src/index.css, so light and dark themes swap without touching components.
 * See DESIGN_SYSTEM.md for the full reference.
 */
const token = (name) => `rgb(var(${name}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  darkMode: ["class", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: token("--c-navy"), 800: token("--c-navy-2"), 900: token("--c-navy") },
        brand: { DEFAULT: token("--c-blue"), dark: token("--c-blue-dark"), soft: token("--c-blue-soft") },
        accent: token("--c-cyan"),
        cyan: { accent: token("--c-cyan") },
        surface: token("--c-bg"),
        card: token("--c-card"),
        elevated: token("--c-elevated"),
        ink: { DEFAULT: token("--c-text"), muted: token("--c-muted") },
        line: token("--c-border"),
        success: token("--c-success"),
        warning: token("--c-warning"),
        danger: token("--c-danger"),
        promo: token("--c-promo"),
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      fontSize: {
        "2xs": ["0.6875rem", { lineHeight: "1rem" }],
      },
      borderRadius: {
        control: "0.5rem",
        card: "0.875rem",
        modal: "1.25rem",
      },
      boxShadow: {
        e1: "0 1px 2px rgb(16 26 43 / 0.05), 0 4px 14px -8px rgb(16 26 43 / 0.12)",
        e2: "0 2px 6px rgb(16 26 43 / 0.06), 0 18px 36px -16px rgb(16 26 43 / 0.22)",
        e3: "0 8px 18px rgb(16 26 43 / 0.10), 0 32px 64px -24px rgb(16 26 43 / 0.32)",
        card: "0 1px 2px rgb(16 26 43 / 0.05), 0 4px 14px -8px rgb(16 26 43 / 0.12)",
        lift: "0 2px 6px rgb(16 26 43 / 0.06), 0 18px 36px -16px rgb(16 26 43 / 0.22)",
        glow: "0 12px 28px -12px rgb(25 200 232 / 0.55)",
      },
      zIndex: {
        header: "40",
        dropdown: "50",
        drawer: "60",
        modal: "70",
        toast: "80",
      },
      maxWidth: {
        page: "80rem",
      },
      keyframes: {
        enter: { from: { opacity: 0, transform: "translateY(8px)" }, to: { opacity: 1, transform: "none" } },
        shimmer: { from: { backgroundPosition: "200% 0" }, to: { backgroundPosition: "-200% 0" } },
        float: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-8px)" } },
        pop: { from: { opacity: 0, transform: "scale(.96)" }, to: { opacity: 1, transform: "scale(1)" } },
      },
      animation: {
        enter: "enter .35s ease-out both",
        shimmer: "shimmer 1.6s linear infinite",
        float: "float 6s ease-in-out infinite",
        pop: "pop .2s ease-out both",
      },
    },
  },
  plugins: [],
};
