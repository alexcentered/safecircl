import { cookies } from "next/headers";
import { accountFromSession } from "./service.js";

export const COOKIE = "safecircl_session";

export function json(data, status = 200, extraHeaders = {}) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store", ...extraHeaders },
  });
}

export function sameOriginWrite(request) {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin" || site === "none";
  const origin = request.headers.get("origin");
  return Boolean(origin) && origin !== "null";
}

export function sessionCookie(token, expires, remember) {
  const parts = [
    `${COOKIE}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    remember ? `Expires=${expires.toUTCString()}` : "",
    process.env.NODE_ENV === "production" ? "Secure" : "",
  ].filter(Boolean);
  return parts.join("; ");
}

export function clearCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export async function currentAccount() {
  const jar = await cookies();
  return accountFromSession(jar.get(COOKIE)?.value || "");
}

export async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}
