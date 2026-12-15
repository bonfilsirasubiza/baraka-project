/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
      },
      colors: {
        /* Calm white/gray system. Category names kept for compatibility. */
        ink: "rgb(var(--c-text) / <alpha-value>)",
        "ink-muted": "rgb(var(--c-muted) / <alpha-value>)",
        surface: "rgb(var(--c-bg) / <alpha-value>)",
        card: "rgb(var(--c-card) / <alpha-value>)",
        elevated: "rgb(var(--c-elevated) / <alpha-value>)",
        line: "rgb(var(--c-border) / <alpha-value>)",
        navy: "rgb(var(--c-text) / <alpha-value>)",
        panel: "rgb(var(--c-bg) / <alpha-value>)",
        brand: "rgb(var(--c-accent) / <alpha-value>)",
        "brand-dark": "rgb(var(--c-accent) / <alpha-value>)",
        accent: "rgb(var(--c-accent) / <alpha-value>)",
        gold: "rgb(var(--c-text) / <alpha-value>)",
        success: "rgb(var(--c-success) / <alpha-value>)",
        warning: "rgb(var(--c-warning) / <alpha-value>)",
        danger: "rgb(var(--c-danger) / <alpha-value>)",
        promo: "rgb(var(--c-promo) / <alpha-value>)",
      },
      /* Stacking order: header stays above scrolling content; menus sit above the header; toasts on top. */
      zIndex: { header: "40", drawer: "50", dropdown: "60", toast: "80" },
      fontSize: { "2xs": ["0.6875rem", { lineHeight: "1rem" }] },
      borderRadius: { control: "0.75rem", card: "1rem", modal: "1.25rem" },
      boxShadow: {
        e1: "0 1px 2px rgb(17 17 17 / .06)",
        e2: "0 4px 16px rgb(17 17 17 / .08)",
        e3: "0 12px 32px rgb(17 17 17 / .12)",
        depth1: "0 1px 2px rgb(17 17 17 / .06), 0 4px 12px rgb(17 17 17 / .06)",
        depth2: "0 1px 2px rgb(17 17 17 / .06), 0 8px 24px rgb(17 17 17 / .10)",
        depth3: "0 2px 4px rgb(17 17 17 / .07), 0 16px 40px rgb(17 17 17 / .14)",
      },
      maxWidth: { page: "78rem" },
      textColor: { mute: "rgb(var(--c-muted) / <alpha-value>)" },
      keyframes: {
        fadeUp: { from: { opacity: 0, transform: "translateY(8px)" }, to: { opacity: 1, transform: "translateY(0)" } },
        shimmer: { "0%": { backgroundPosition: "200% 0" }, "100%": { backgroundPosition: "-200% 0" } },
        scaleIn: { from: { opacity: 0, transform: "scale(.97)" }, to: { opacity: 1, transform: "scale(1)" } },
      },
      animation: {
        fadeUp: "fadeUp .35s cubic-bezier(.22,1,.36,1) both",
        shimmer: "shimmer 1.4s linear infinite",
        scaleIn: "scaleIn .25s cubic-bezier(.22,1,.36,1) both",
      },
    },
  },
  plugins: [],
};
