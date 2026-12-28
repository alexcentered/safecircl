import { BASE_PATH, withBase } from "./base-path.js";

const IS_STATIC_PREVIEW = process.env.NEXT_PUBLIC_STATIC_PREVIEW === "1";

/**
 * App API helper. In the GitHub Pages preview this runs entirely in the browser.
 * In the local/server app it calls the Next.js route handlers.
 */
export async function api(path, options = {}) {
  const apiPath = path.startsWith("/api") ? path : `/api${path.startsWith("/") ? path : `/${path}`}`;

  if (IS_STATIC_PREVIEW) {
    try {
      if (typeof window !== "undefined") {
        const { ensureBrowserDb } = await import("./db-browser.js");
        await ensureBrowserDb();
      }
      const { handleClientApi } = await import("./client-api.js");
      const result = await handleClientApi(apiPath, options);
      const data = result.data || { ok: false, errors: ["The preview did not respond."] };
      if (result.status === 401) data.expired = true;
      return data;
    } catch (error) {
      const message =
        error?.name === "BrowserStorageError"
          ? error.message
          : "SafeCircl could not start the browser preview. Check your connection and try again.";
      return {
        ok: false,
        storage: true,
        retryable: error?.retryable !== false,
        errors: [message],
      };
    }
  }

  const response = await fetch(withBase(apiPath), {
    credentials: "same-origin",
    headers: { "content-type": "application/json", ...(options.headers || {}) },
    ...options,
  });

  if (apiPath === "/api/export" && response.ok) {
    const blob = await response.blob();
    return { ok: true, blob, filename: "safecircl-export.json" };
  }

  const data = await response.json().catch(() => ({ ok: false, errors: ["The server did not respond."] }));
  if (response.status === 401) data.expired = true;
  return data;
}

export async function downloadExport() {
  if (IS_STATIC_PREVIEW) {
    const data = await api("/api/export");
    if (data.expired || data.errors) return { ok: false, ...data };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    triggerDownload(blob, "safecircl-export.json");
    return { ok: true };
  }
  const response = await fetch(withBase("/api/export"), { credentials: "same-origin" });
  if (response.status === 401) return { ok: false, expired: true, errors: ["Your session ended. Log in again to continue."] };
  if (!response.ok) return { ok: false, errors: ["Could not download your data."] };
  const blob = await response.blob();
  triggerDownload(blob, "safecircl-export.json");
  return { ok: true };
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export { BASE_PATH, IS_STATIC_PREVIEW, withBase };
