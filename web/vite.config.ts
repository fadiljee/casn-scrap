import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const repoRoot = path.resolve(__dirname, "..");

function serveAndCopyRootAssets(): Plugin {
  return {
    name: "serve-and-copy-root-assets",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlPath = (req.url || "").split("?")[0];
        if (urlPath.startsWith("/data/") || urlPath.startsWith("/config/")) {
          const filePath = path.join(repoRoot, urlPath);
          if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
            res.setHeader("Content-Type", "application/json; charset=utf-8");
            res.setHeader("Cache-Control", "public, max-age=300");
            const acceptEncoding = String(req.headers["accept-encoding"] || "");
            if (acceptEncoding.includes("gzip")) {
              res.setHeader("Content-Encoding", "gzip");
              fs.createReadStream(filePath).pipe(zlib.createGzip({ level: 4 })).pipe(res);
            } else {
              fs.createReadStream(filePath).pipe(res);
            }
            return;
          }
        }
        next();
      });
    },
    closeBundle() {
      const distDir = path.resolve(__dirname, "dist");
      for (const folder of ["data", "config"]) {
        const src = path.join(repoRoot, folder);
        const dest = path.join(distDir, folder);
        if (fs.existsSync(src)) {
          fs.cpSync(src, dest, { recursive: true });
        }
      }
      // GitHub Pages fallback copy so unknown paths still load the app shell.
      const indexHtml = path.join(distDir, "index.html");
      const notFoundHtml = path.join(distDir, "404.html");
      if (fs.existsSync(indexHtml)) {
        fs.copyFileSync(indexHtml, notFoundHtml);
      }
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), serveAndCopyRootAssets()],
  worker: {
    format: "es",
  },
});
