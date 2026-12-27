import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import { defineConfig } from "vite";

const root = path.resolve(__dirname);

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
  server: {
    port: 4173,
    strictPort: true,
    host: "0.0.0.0",
  },
  build: {
    outDir: path.resolve(root, "../build"),
    emptyOutDir: false,
    chunkSizeWarningLimit: 4000,
  },
});
