import { createHash, createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { AppError } from "@/lib/errors";

/**
 * AES-256-GCM token encryption for CloudHike Connect access tokens.
 *
 * Format: `v1.<iv>.<tag>.<ciphertext>` where each part is base64url.
 * The key is derived from `ENCRYPTION_KEY` with SHA-256 (so any length works);
 * a random 12-byte IV is generated per encryption. The GCM tag makes tampering
 * detectable and the version prefix allows future key/algorithm rotation.
 *
 * Deliberately free of `server-only` so the pure helpers can be unit tested in
 * Node; the env is read lazily at call time.
 */

const VERSION = "v1";
const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;

function deriveKey(secret?: string): Buffer {
  const raw = secret ?? process.env.ENCRYPTION_KEY;
  if (!raw || raw.length < 16) {
    throw new AppError({
      code: "ENCRYPTION_NOT_CONFIGURED",
      status: 503,
      messageBn: "সার্ভারে এনক্রিপশন কী কনফিগার করা নেই। অ্যাডমিনের সাথে যোগাযোগ করুন।",
      messageEn: "ENCRYPTION_KEY is not configured.",
    });
  }
  return createHash("sha256").update(raw, "utf8").digest();
}

function toBase64Url(buffer: Buffer): string {
  return buffer.toString("base64url");
}

function fromBase64Url(value: string): Buffer {
  return Buffer.from(value, "base64url");
}

/** Encrypts a secret (e.g. a CloudHike access token) for storage at rest. */
export function encryptToken(plaintext: string, keyOverride?: string): string {
  if (!plaintext) {
    throw new AppError({
      code: "ENCRYPTION_EMPTY_INPUT",
      status: 400,
      messageBn: "এনক্রিপ্ট করার জন্য কোনো টোকেন পাওয়া যায়নি।",
      messageEn: "Cannot encrypt an empty token.",
    });
  }
  const key = deriveKey(keyOverride);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, toBase64Url(iv), toBase64Url(tag), toBase64Url(ciphertext)].join(".");
}

/** Decrypts a value produced by `encryptToken`; throws `TOKEN_DECRYPT_FAILED`. */
export function decryptToken(payload: string, keyOverride?: string): string {
  const parts = payload.split(".");
  if (parts.length !== 4 || parts[0] !== VERSION) {
    throw new AppError({
      code: "TOKEN_DECRYPT_FAILED",
      status: 500,
      messageBn: "সংরক্ষিত টোকেনটি পড়া যাচ্ছে না। আবার কানেক্ট করুন।",
      messageEn: "Stored token has an unsupported format.",
    });
  }

  const [, ivPart, tagPart, dataPart] = parts;
  const key = deriveKey(keyOverride);

  try {
    const iv = fromBase64Url(ivPart);
    const tag = fromBase64Url(tagPart);
    if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) {
      throw new Error("bad iv/tag length");
    }
    const decipher = createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([
      decipher.update(fromBase64Url(dataPart)),
      decipher.final(),
    ]);
    return plaintext.toString("utf8");
  } catch {
    throw new AppError({
      code: "TOKEN_DECRYPT_FAILED",
      status: 500,
      messageBn: "সংরক্ষিত টোকেনটি ডিক্রিপ্ট করা যায়নি। আবার কানেক্ট করুন।",
      messageEn: "Stored token could not be decrypted.",
    });
  }
}

/** Cheap check used by status endpoints — never decrypts. */
export function looksEncrypted(value: string | null | undefined): boolean {
  if (!value) return false;
  return value.startsWith(`${VERSION}.`) && value.split(".").length === 4;
}

export const TOKEN_CRYPTO_VERSION = VERSION;
