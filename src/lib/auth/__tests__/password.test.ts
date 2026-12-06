import { describe, expect, it } from "vitest";
import { hashPassword as legacyScryptHash } from "better-auth/crypto";
import { hashPassword, verifyPassword } from "../password";

describe("auth password hashing", () => {
  it("hashes with pbkdf2_sha256 and verifies matching passwords", async () => {
    const hash = await hashPassword("SecretPass#2026");
    expect(hash.startsWith("pbkdf2_sha256$100000$")).toBe(true);

    expect(await verifyPassword({ hash, password: "SecretPass#2026" })).toBe(true);
    expect(await verifyPassword({ hash, password: "WrongPassword" })).toBe(false);
  });

  it("verifies legacy Better Auth scrypt hashes for existing users", async () => {
    const legacyHash = await legacyScryptHash("LegacyPass#123");
    expect(legacyHash.includes(":")).toBe(true);

    expect(await verifyPassword({ hash: legacyHash, password: "LegacyPass#123" })).toBe(true);
    expect(await verifyPassword({ hash: legacyHash, password: "WrongLegacyPassword" })).toBe(false);
  });

  it("rejects malformed pbkdf2 hashes safely", async () => {
    expect(await verifyPassword({ hash: "pbkdf2_sha256$bad$zz$00", password: "test" })).toBe(false);
  });
});
