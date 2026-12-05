import { describe, expect, it } from "vitest";
import {
  TOKEN_CRYPTO_VERSION,
  decryptToken,
  encryptToken,
  looksEncrypted,
} from "@/lib/connect/token-crypto";
import { AppError } from "@/lib/errors";

const KEY = "test-encryption-key-that-is-long-enough";

describe("token encryption (AES-256-GCM)", () => {
  it("round-trips a token", () => {
    const token = "ict_live_0123456789abcdef";
    const encrypted = encryptToken(token, KEY);

    expect(encrypted.startsWith(`${TOKEN_CRYPTO_VERSION}.`)).toBe(true);
    expect(encrypted.split(".")).toHaveLength(4);
    expect(encrypted).not.toContain(token);
    expect(decryptToken(encrypted, KEY)).toBe(token);
  });

  it("uses a fresh random IV per encryption", () => {
    const a = encryptToken("same-token", KEY);
    const b = encryptToken("same-token", KEY);
    expect(a).not.toBe(b);
    expect(decryptToken(a, KEY)).toBe("same-token");
    expect(decryptToken(b, KEY)).toBe("same-token");
  });

  it("rejects a wrong key", () => {
    const encrypted = encryptToken("secret", KEY);
    expect(() => decryptToken(encrypted, `${KEY}-different`)).toThrow(AppError);
  });

  it("detects tampering", () => {
    const encrypted = encryptToken("secret", KEY);
    const parts = encrypted.split(".");
    const tampered = [...parts];
    const cipher = Buffer.from(tampered[3], "base64url");
    cipher[0] = cipher[0] ^ 0xff;
    tampered[3] = cipher.toString("base64url");
    expect(() => decryptToken(tampered.join("."), KEY)).toThrow(AppError);
  });

  it("rejects unsupported formats and empty input", () => {
    expect(() => decryptToken("v0.a.b.c", KEY)).toThrow(AppError);
    expect(() => decryptToken("plain-token", KEY)).toThrow(AppError);
    expect(() => encryptToken("", KEY)).toThrow(AppError);
    expect(looksEncrypted(encryptToken("x", KEY))).toBe(true);
    expect(looksEncrypted("plain")).toBe(false);
  });

  it("requires ENCRYPTION_KEY when no override is given", () => {
    const previous = process.env.ENCRYPTION_KEY;
    delete process.env.ENCRYPTION_KEY;
    try {
      expect(() => encryptToken("value")).toThrow(AppError);
    } finally {
      if (previous !== undefined) process.env.ENCRYPTION_KEY = previous;
    }
  });
});
