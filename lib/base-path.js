/** Public path prefix. Empty for local server; `/safecircl` for GitHub Pages. */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

/** Prefix an in-app path with the base path. Leaves absolute and special URLs alone. */
export function withBase(path = "/") {
  if (!path) return BASE_PATH ? `${BASE_PATH}/` : "/";
  if (/^(https?:|mailto:|tel:|data:|#)/i.test(path)) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  const match = normalized.match(/^([^?#]*)(.*)$/);
  let pathname = match?.[1] || "/";
  const rest = match?.[2] || "";
  if (BASE_PATH && pathname !== "/" && !pathname.endsWith("/") && !/\.[a-z0-9]+$/i.test(pathname)) {
    pathname += "/";
  }
  return `${BASE_PATH}${pathname}${rest}`;
}

export const IS_STATIC_PREVIEW = process.env.NEXT_PUBLIC_STATIC_PREVIEW === "1";
