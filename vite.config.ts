import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  define: {
    global: "window",
    "process.env": {},
  },
  resolve: {
    alias: {
      buffer: "buffer/",
    },
  },
  server: {
    proxy: {
      "/pumpapi": {
        target: "https://frontend-api-v3.pump.fun",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/pumpapi/, ""),
      },
    },
  },
});
