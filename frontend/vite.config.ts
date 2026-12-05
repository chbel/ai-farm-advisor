import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// In development, API calls go to the gateway; in production nginx proxies /api.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { "/api": "http://127.0.0.1:8000" },
  },
  test: {
    environment: "jsdom",
    globals: false,
  },
});
