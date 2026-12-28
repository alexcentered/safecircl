import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "out");
const base = "/safecircl";
const port = Number(process.env.PORT || 4173);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
  ".txt": "text/plain; charset=utf-8",
};

async function send(res, filePath, status = 200) {
  const data = await readFile(filePath);
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(status, { "content-type": TYPES[ext] || "application/octet-stream", "cache-control": "no-cache" });
  res.end(data);
}

async function resolveFile(urlPath) {
  let relative = urlPath;
  if (relative.startsWith(base)) relative = relative.slice(base.length) || "/";
  if (relative.includes("\0")) return null;
  let decoded = relative;
  try {
    decoded = decodeURIComponent(relative);
  } catch {
    decoded = relative;
  }
  const clean = path.posix.normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, "");
  const candidates = [];
  if (clean.endsWith("/")) {
    candidates.push(path.join(root, clean, "index.html"));
  } else {
    candidates.push(path.join(root, clean));
    candidates.push(path.join(root, `${clean}.html`));
    candidates.push(path.join(root, clean, "index.html"));
  }
  for (const candidate of candidates) {
    try {
      const info = await stat(candidate);
      if (info.isFile()) return candidate;
    } catch {
      // try next
    }
  }
  return null;
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "127.0.0.1"}`);
    if (url.pathname === "/" || url.pathname === "") {
      res.writeHead(302, { location: `${base}/` });
      res.end();
      return;
    }
    const file = await resolveFile(url.pathname);
    if (file) {
      await send(res, file);
      return;
    }
    // Mirror GitHub Pages: unknown paths, including token deep links, serve 404.html.
    await send(res, path.join(root, "404.html"), 404);
  } catch (error) {
    res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    res.end(String(error));
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`SafeCircl Pages preview at http://127.0.0.1:${port}${base}/`);
});
