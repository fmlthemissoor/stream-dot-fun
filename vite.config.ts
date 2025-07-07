import inject from "@rollup/plugin-inject";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    inject({
      Buffer: ["buffer", "Buffer"],
    }),
  ],
  resolve: {
    alias: {
      buffer: "buffer/",
    },
  },
  base: "/",
});
