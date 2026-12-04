import { describe, expect, it } from "vitest";
import { signSessionToken, verifySessionToken } from "@/lib/auth/jwt";

const SECRET = "test-secret-at-least-16-characters-long";

describe("session JWT", () => {
  it("round-trips the uid and CloudHike token", async () => {
    const token = await signSessionToken({ uid: "user_123", ch: "ch_token" }, SECRET);
    const claims = await verifySessionToken(token, SECRET);
    expect(claims).toEqual({ uid: "user_123", ch: "ch_token" });
  });

  it("rejects a token signed with another secret", async () => {
    const token = await signSessionToken({ uid: "user_123", ch: "ch_token" }, SECRET);
    const claims = await verifySessionToken(token, "another-secret-at-least-16-chars");
    expect(claims).toBeNull();
  });

  it("rejects malformed tokens", async () => {
    expect(await verifySessionToken("not-a-jwt", SECRET)).toBeNull();
  });

  it("refuses a weak secret", async () => {
    await expect(signSessionToken({ uid: "u", ch: "c" }, "short")).rejects.toThrow(
      /AUTH_SECRET/,
    );
  });
});
