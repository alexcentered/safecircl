import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";

export function id(prefix = "") {
  return prefix + randomBytes(12).toString("hex");
}

export function token() {
  return randomBytes(24).toString("base64url");
}

export function hashToken(value) {
  return createHash("sha256").update(String(value)).digest("hex");
}

export function resetCode() {
  return String(randomInt(100000, 1000000));
}

export function hashesEqual(left, right) {
  const a = Buffer.from(String(left || ""));
  const b = Buffer.from(String(right || ""));
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || "").split(":");
  if (!salt || !hash) return false;
  const next = scryptSync(password, salt, 32);
  const prev = Buffer.from(hash, "hex");
  if (prev.length !== next.length) return false;
  return timingSafeEqual(prev, next);
}
