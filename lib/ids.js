import { scrypt } from "@noble/hashes/scrypt.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, hexToBytes, randomBytes as nobleRandom, utf8ToBytes } from "@noble/hashes/utils.js";

function randomBytes(size) {
  return nobleRandom(size);
}

export function id(prefix = "") {
  return prefix + bytesToHex(randomBytes(12));
}

export function token() {
  const bytes = randomBytes(24);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const base64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(bytes).toString("base64");
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function hashToken(value) {
  return bytesToHex(sha256(utf8ToBytes(String(value))));
}

export function resetCode() {
  const bytes = randomBytes(3);
  const n = ((bytes[0] << 16) | (bytes[1] << 8) | bytes[2]) % 900000;
  return String(100000 + n);
}

export function hashesEqual(left, right) {
  const a = String(left || "");
  const b = String(right || "");
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i += 1) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

export function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = scrypt(utf8ToBytes(String(password)), salt, { N: 16384, r: 8, p: 1, dkLen: 32 });
  return `${bytesToHex(salt)}:${bytesToHex(hash)}`;
}

export function verifyPassword(password, stored) {
  const [saltHex, hashHex] = String(stored || "").split(":");
  if (!saltHex || !hashHex) return false;
  try {
    const salt = hexToBytes(saltHex);
    const expected = hexToBytes(hashHex);
    const next = scrypt(utf8ToBytes(String(password)), salt, { N: 16384, r: 8, p: 1, dkLen: 32 });
    if (expected.length !== next.length) return false;
    let out = 0;
    for (let i = 0; i < expected.length; i += 1) out |= expected[i] ^ next[i];
    return out === 0;
  } catch {
    return false;
  }
}
