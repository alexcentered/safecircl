import { readFile, rename, rm, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const apiDir = path.join(root, "app", "api");
const apiParked = path.join(root, "app", "_api_server_only");

function run(command, args, env = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: "inherit",
      env: { ...process.env, ...env },
    });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(" ")} exited with ${code}`));
    });
  });
}

let parked = false;
try {
  await rename(apiDir, apiParked);
  parked = true;
  await run("npx", ["next", "build", "--webpack"], {
    GITHUB_PAGES: "1",
    NEXT_PUBLIC_STATIC_PREVIEW: "1",
    NEXT_PUBLIC_BASE_PATH: "/safecircl",
  });

  const outDir = path.join(root, "out");
  const notFound = path.join(outDir, "404.html");
  const router = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>SafeCircl</title>
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <script>
    (function () {
      var base = "/safecircl";
      var path = location.pathname;
      if (path.indexOf(base) !== 0) return;
      var rest = path.slice(base.length) || "/";
      var match = rest.match(/^\\/(consent|status|safety)\\/([^/]+)\\/?$/);
      if (match && match[2] !== "-") {
        var target = base + "/" + match[1] + "/-/?token=" + encodeURIComponent(match[2]);
        location.replace(target + location.search.replace(/^\\?/, "&").replace(/^&/, "?") + location.hash);
        return;
      }
      location.replace(base + "/");
    })();
  </script>
</head>
<body>
  <p>Loading SafeCircl…</p>
</body>
</html>
`;
  await writeFile(notFound, router);

  // Keep a copy for GitHub Pages deep-link fallbacks.
  await writeFile(path.join(outDir, "404-router.html"), router);

  // Ensure .nojekyll so underscore paths and assets are served as-is.
  await writeFile(path.join(outDir, ".nojekyll"), "");

  // Rewrite public shell paths for the service worker and manifest when present.
  const swPath = path.join(outDir, "sw.js");
  try {
    let sw = await readFile(swPath, "utf8");
    sw = sw
      .replaceAll('"/', '"/safecircl/')
      .replaceAll("'/ ", "'/safecircl/")
      .replaceAll("caches.match(\"/safecircl/app\")", 'caches.match("/safecircl/app/")');
    // Avoid double-prefix if the file already used relative paths.
    sw = sw.replaceAll("/safecircl/safecircl/", "/safecircl/");
    await writeFile(swPath, sw);
  } catch {
    // optional
  }

  const manifestPath = path.join(outDir, "manifest.webmanifest");
  try {
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    manifest.start_url = "/safecircl/app/";
    manifest.scope = "/safecircl/";
    if (Array.isArray(manifest.icons)) {
      manifest.icons = manifest.icons.map((icon) => ({
        ...icon,
        src: icon.src?.startsWith("/safecircl") ? icon.src : `/safecircl${icon.src}`,
      }));
    }
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  } catch {
    // optional
  }

  console.log("GitHub Pages static build ready in out/");
} finally {
  if (parked) {
    await rename(apiParked, apiDir).catch(async () => {
      // If a concurrent process restored it, ignore.
      try {
        await rm(apiParked, { recursive: true, force: true });
      } catch {
        // ignore
      }
    });
  }
}
