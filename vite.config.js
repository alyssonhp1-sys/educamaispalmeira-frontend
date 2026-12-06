import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

function imagemPublica(url) {
  const relativo = String(url || "").split("?")[0];
  if (!relativo.startsWith("/static/img/")) return null;
  const arquivo = path.join(process.cwd(), "public", relativo);
  return fs.existsSync(arquivo) ? relativo : null;
}

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": { target: "http://127.0.0.1:5000", changeOrigin: true },
      "/documentos": { target: "http://127.0.0.1:5000", changeOrigin: true },
      "/relatorio": { target: "http://127.0.0.1:5000", changeOrigin: true },
      "/static": {
        target: "http://127.0.0.1:5000",
        changeOrigin: true,
        bypass(req) {
          return imagemPublica(req.url);
        },
      },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
