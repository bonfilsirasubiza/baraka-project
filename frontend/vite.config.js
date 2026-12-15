import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": process.env.API_TARGET || "http://localhost:8080" } },
  build: {
    rollupOptions: { output: { manualChunks: (id) => (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id) ? "react" : undefined) } },
  },
  test: { environment: "jsdom" },
});
