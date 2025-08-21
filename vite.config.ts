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
      // Dev-only WS proxy for Pump.fun livechat (Socket.IO)
      "/pumpws": {
        target: "https://livechat.pump.fun",
        changeOrigin: true,
        ws: true,
        secure: false,
        // Map /pumpws -> /socket.io (Socket.IO default path on the target)
        rewrite: (path) => path.replace(/^\/pumpws/, "/socket.io"),
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq) => {
            proxyReq.setHeader("Origin", "https://pump.fun");
          });
          proxy.on("proxyReqWs", (proxyReq) => {
            proxyReq.setHeader("Origin", "https://pump.fun");
          });
        },
      },
      // Dev-only proxy for Pump.fun livestream API (avoids CF/origin issues)
      "/livestream": {
        target: "https://livestream-api.pump.fun",
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/livestream/, ""),
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq) => {
            proxyReq.setHeader("Origin", "https://pump.fun");
          });
        },
      },
      // Dev-only WS proxy for GMGN to avoid CF/origin issues in local browsers
      "/gmgnws": {
        target: "wss://ws.gmgn.ai", // target host only; we add path in rewrite
        changeOrigin: true,
        ws: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/gmgnws/, "/quotation"),
      },
    },
  },
});
