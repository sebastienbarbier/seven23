import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import { defineConfig } from "vite";

const root = import.meta.dirname;

export default defineConfig({
  root,
  publicDir: false,
  plugins: [react(), tailwindcss()],
  define: {
    __SHELLUI_TARGET__: JSON.stringify("web"),
  },
  resolve: {
    alias: {
      "@shellui/config": path.resolve(root, "shellui-config.js"),
      "@mlc-ai/web-llm": path.resolve(root, "webllm-stub.js"),
    },
    dedupe: ["react", "react-dom", "@shellui/sdk"],
  },
  optimizeDeps: {
    rolldownOptions: {
      // A worker of the Shellui AI features, which Seven23 does not use. Vite cannot
      // prepare it for the development server, and stops.
      external: [/\?worker/],
    },
  },
  server: {
    port: 4173,
    strictPort: true,
    host: "0.0.0.0",
  },
  build: {
    outDir: path.resolve(root, "../build"),
    emptyOutDir: false,
    // Vite 8 would only support browsers from 2023. Keep the older ones.
    target: ["es2020", "edge88", "firefox78", "chrome87", "safari14"],
    chunkSizeWarningLimit: 4000,
  },
});
