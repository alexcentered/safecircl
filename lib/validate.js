const NAME = /^[\p{L}][\p{L}\p{M}'’.\- ]{0,58}[\p{L}\p{M}.]?$/u;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SPECIAL = /[^A-Za-z0-9]/;

export function passwordRules(password) {
  const value = String(password || "");
  return [
    [value.length >= 8, "At least 8 characters"],
    [/[A-Z]/.test(value), "One uppercase letter"],
    [/[a-z]/.test(value), "One lowercase letter"],
    [/[0-9]/.test(value), "One number"],
    [SPECIAL.test(value), "One special character"],
  ];
}

export function passwordOk(password) {
  return passwordRules(password).every(([ok]) => ok);
}

export function cleanName(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

export function nameOk(value) {
  const name = cleanName(value);
  return name.length >= 1 && name.length <= 60 && NAME.test(name);
}

export function emailOk(value) {
  return EMAIL.test(String(value || "").trim().toLowerCase());
}

export function digits(value) {
  return String(value || "").replace(/\D/g, "");
}

export function phoneOk(country, phone) {
  const raw = String(phone || "").trim();
  if (!raw) return true;
  const n = digits(raw);
  if (country === "+1") return n.length === 10 || (n.length === 11 && n.startsWith("1"));
  return n.length >= 6 && n.length <= 15;
}

export function normalizePhone(country, phone) {
  const n = digits(phone);
  if (!n) return "";
  if (country === "+1") {
    const local = n.length === 11 && n.startsWith("1") ? n.slice(1) : n;
    return `+1${local}`;
  }
  return `${country}${n}`;
}

export function placeOk(value) {
  const text = String(value || "").trim();
  if (!text) return true;
  return /[\p{L}\p{N}]/u.test(text) && text.length <= 80;
}

export function postalOk(value) {
  const text = String(value || "").trim();
  if (!text) return true;
  return /[\p{L}\p{N}]/u.test(text) && text.length <= 16;
}

export function birthYearOk(value) {
  if (value === "" || value == null) return true;
  const year = Number(value);
  const now = new Date().getUTCFullYear();
  return Number.isInteger(year) && year >= 1900 && year <= now - 13;
}

export function smsLengthOk(text) {
  return String(text || "").length <= 160;
}

export function hoursOk(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n <= 72;
}
