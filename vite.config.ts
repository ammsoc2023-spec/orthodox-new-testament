import preact from "@preact/preset-vite";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { Connect, Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { VitePWA } from "vite-plugin-pwa";

const root = fileURLToPath(new URL(".", import.meta.url));

// Public path. "/" for local dev, Netlify and previews; "/orthodox-new-testament/" for GitHub Pages
// (set via VITE_BASE, see scripts/deploy-gh-pages.sh).
const publicBase = (() => {
  const raw = process.env.VITE_BASE?.trim() || "/";
  const withLead = raw.startsWith("/") ? raw : `/${raw}`;
  return withLead.endsWith("/") ? withLead : `${withLead}/`;
})();

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

function dataFile(url: string | undefined): string | null {
  const pathname = decodeURIComponent((url ?? "").split("?")[0] ?? "");
  if (!pathname.startsWith(`${publicBase}data/`) || pathname.includes("\0") || pathname.includes("..")) return null;
  const full = resolve(root, pathname.slice(publicBase.length));
  const base = resolve(root, "data");
  if (full !== base && !full.startsWith(base + sep)) return null;
  if (!existsSync(full) || !statSync(full).isFile()) return null;
  return full;
}

async function handleTts(req: Connect.IncomingMessage, res: import("node:http").ServerResponse) {
  const mod = await import(pathToFileURL(join(root, "api/tts.js")).href);
  const host = req.headers.host || "127.0.0.1";
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") headers.set(key, value);
    else if (Array.isArray(value)) value.forEach((item) => headers.append(key, item));
  }
  const chunks: Buffer[] = [];
  if (req.method !== "GET" && req.method !== "HEAD") {
    for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const request = new Request(`http://${host}${req.url}`, {
    method: req.method,
    headers,
    body: chunks.length ? Buffer.concat(chunks) : undefined,
  });
  const response: Response =
    req.method === "GET" ? await mod.GET(request) : req.method === "POST" ? await mod.POST(request) : new Response("method", { status: 405 });
  res.statusCode = response.status;
  response.headers.forEach((value, key) => res.setHeader(key, value));
  res.end(Buffer.from(await response.arrayBuffer()));
}

function libraryPlugin(): Plugin {
  const attach: Connect.NextHandleFunction = async (req, res, next) => {
    const url = req.url ?? "";
    if (url.startsWith(`${publicBase}api/tts`)) {
      try {
        await handleTts(req, res);
      } catch {
        res.statusCode = 500;
        res.end("error");
      }
      return;
    }
    const file = dataFile(url);
    if (!file) {
      next();
      return;
    }
    const type = extname(file) === ".json" ? "application/json; charset=utf-8" : "application/octet-stream";
    res.setHeader("content-type", type);
    res.end(readFileSync(file));
  };
  return {
    name: "study-library",
    configureServer(server) {
      server.middlewares.use(attach);
    },
    configurePreviewServer(server) {
      server.middlewares.use(attach);
    },
    generateBundle() {
      for (const file of walk(join(root, "data"))) {
        const fileName = relative(root, file).split(sep).join("/");
        this.emitFile({ type: "asset", fileName, source: readFileSync(file) });
      }
    },
  };
}

export default defineConfig({
  base: publicBase,
  plugins: [
    preact(),
    libraryPlugin(),
    ...VitePWA({
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.js",
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "icons/*.png"],
      injectManifest: {
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,json,webmanifest}"],
      },
      manifest: {
        name: "ORTHODOX NEW TESTAMENT & COMMENTARY",
        short_name: "Orthodox NT",
        description: "Bilingual English and Macedonian Orthodox study New Testament.",
        display: "standalone",
        background_color: "#f4ecdc",
        theme_color: "#7a1c2a",
        start_url: publicBase,
        scope: publicBase,
        lang: "en",
        icons: [
          { src: `${publicBase}icons/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
          { src: `${publicBase}icons/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
          { src: `${publicBase}icons/icon-512-maskable.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
  preview: { host: "127.0.0.1", port: 4173, strictPort: true },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
  },
});
