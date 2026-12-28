import { IS_STATIC_PREVIEW } from "./base-path.js";

const KEY = "safecircl_session";

export function readSessionToken() {
  if (!IS_STATIC_PREVIEW || typeof window === "undefined") return "";
  try {
    return localStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
}

export function writeSessionToken(token, remember) {
  if (!IS_STATIC_PREVIEW || typeof window === "undefined") return;
  try {
    if (!token) {
      localStorage.removeItem(KEY);
      return;
    }
    localStorage.setItem(KEY, token);
    if (!remember) {
      // Session-style: clear when the tab group closes by also mirroring to sessionStorage.
      sessionStorage.setItem(KEY, token);
    }
  } catch {
    // Storage may be unavailable in private mode; auth simply will not persist.
  }
}

export function clearSessionToken() {
  writeSessionToken("", false);
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
