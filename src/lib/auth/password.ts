import { verifyPassword as verifyLegacyScryptPassword } from "better-auth/crypto";

const PBKDF2_PREFIX = "pbkdf2_sha256";
const PBKDF2_ITERATIONS = 100_000;
const SALT_BYTES = 16;
const KEY_BITS = 256;

const encoder = new TextEncoder();

function toHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i]!.toString(16).padStart(2, "0");
  }
  return out;
}

function fromHex(hex: string): Uint8Array | null {
  if (hex.length === 0 || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) {
    return null;
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function derivePbkdf2Hex(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password.normalize("NFKC")),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt,
      iterations,
    },
    keyMaterial,
    KEY_BITS,
  );
  return toHex(new Uint8Array(bits));
}

/**
 * Hashes a password with WebCrypto PBKDF2-HMAC-SHA256.
 * Runs in native C++ (~1-3ms in Cloudflare Workers), avoiding pure-JS scrypt CPU spikes.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(new ArrayBuffer(SALT_BYTES));
  crypto.getRandomValues(salt);
  const derivedHex = await derivePbkdf2Hex(password, salt, PBKDF2_ITERATIONS);
  return `${PBKDF2_PREFIX}$${PBKDF2_ITERATIONS}$${toHex(salt)}$${derivedHex}`;
}

/**
 * Verifies a password against either the fast PBKDF2 format or Better Auth's
 * legacy scrypt (`salt:key`) format so existing user accounts continue to work.
 */
export async function verifyPassword({
  hash,
  password,
}: {
  hash: string;
  password: string;
}): Promise<boolean> {
  if (hash.startsWith(`${PBKDF2_PREFIX}$`)) {
    const parts = hash.split("$");
    if (parts.length !== 4) return false;
    const iterations = Number.parseInt(parts[1] ?? "", 10);
    const saltBytes = fromHex(parts[2] ?? "");
    const expectedHex = parts[3] ?? "";
    if (!Number.isFinite(iterations) || iterations < 10_000 || !saltBytes || !expectedHex) {
      return false;
    }
    const saltCopy = new Uint8Array(new ArrayBuffer(saltBytes.length));
    saltCopy.set(saltBytes);
    const actualHex = await derivePbkdf2Hex(password, saltCopy, iterations);
    return constantTimeEqualHex(actualHex, expectedHex);
  }

  return verifyLegacyScryptPassword({ hash, password });
}
