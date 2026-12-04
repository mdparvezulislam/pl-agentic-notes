import { describe, expect, it } from "vitest";
import {
  TOKEN_CRYPTO_VERSION,
  decryptToken,
  encryptToken,
  looksEncrypted,
} from "@/lib/connect/token-crypto";
import { AppError } from "@/lib/errors";
import {
  buildServiceRows,
  summarizeServices,
  type ServiceFacts,
} from "@/lib/connect/service-status";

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

describe("CloudHike service matrix", () => {
  const readyFacts: ServiceFacts = {
    database: true,
    auth: true,
    storage: true,
    ai: true,
    jobs: true,
    browserbase: true,
    stripe: true,
    google: true,
    connected: true,
  };

  it("reports all eight services with requirements", () => {
    const rows = buildServiceRows(readyFacts);
    expect(rows.map((row) => row.id)).toEqual([
      "postgres",
      "auth",
      "storage",
      "ai",
      "jobs",
      "browserbase",
      "stripe",
      "google",
    ]);
    expect(rows.filter((row) => row.requirement === "required")).toHaveLength(5);
    expect(rows.every((row) => row.status === "ready")).toBe(true);
    expect(summarizeServices(rows)).toBe("ready");
  });

  it("flags missing required services", () => {
    const rows = buildServiceRows({ ...readyFacts, database: false, ai: false });
    expect(rows.find((row) => row.id === "postgres")?.status).toBe("missing");
    expect(summarizeServices(rows)).toBe("missing");
  });

  it("uses the stored snapshot for the connected workspace", () => {
    const rows = buildServiceRows({
      ...readyFacts,
      database: false,
      snapshot: { jobs: { status: "deploying" } },
    });
    expect(rows.find((row) => row.id === "jobs")?.status).toBe("deploying");
    expect(rows.find((row) => row.id === "postgres")?.status).toBe("missing");
  });

  it("marks optional third-party services without keys as missing", () => {
    const rows = buildServiceRows({
      ...readyFacts,
      browserbase: false,
      stripe: false,
      google: false,
    });
    expect(rows.find((row) => row.id === "browserbase")?.status).toBe("missing");
    // Optional rows do not block readiness.
    expect(summarizeServices(rows)).toBe("ready");
  });
});
