/** One design system for every role. */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#101827",
        surface: "#F5F7FB",
        brand: { DEFAULT: "#2563EB", dark: "#1D4ED8" },
        cyan: { accent: "#22D3EE" },
        promo: "#C2410C",
      },
      boxShadow: { card: "0 1px 2px rgba(16,24,39,.06), 0 8px 24px -12px rgba(16,24,39,.18)", lift: "0 18px 40px -16px rgba(37,99,235,.38)" },
      borderRadius: { card: "14px" },
      keyframes: { enter: { from: { opacity: 0, transform: "translateY(8px)" }, to: { opacity: 1, transform: "none" } } },
      animation: { enter: "enter .35s ease-out both" },
    },
  },
  plugins: [],
};
