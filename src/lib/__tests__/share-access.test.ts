import { describe, expect, it } from "vitest";
import {
  MAX_INVITES_PER_REQUEST,
  ShareInviteSchema,
  buildInviteEmail,
  buildShareUrl,
  escapeHtml,
  isShareToken,
  normalizeEmail,
  normalizeInviteEmails,
  parseShareToken,
  resolveShareRole,
  tokenFromUuid,
} from "@/lib/notebooks/share-access";

const ownerId = "user_owner";
const viewerId = "user_viewer";

function shares(...rows: Array<{ email: string; role?: string; acceptedByUserId?: string | null }>) {
  return rows.map((row) => ({
    invitedEmail: row.email,
    role: row.role ?? "view",
    acceptedByUserId: row.acceptedByUserId ?? null,
  }));
}

describe("resolveShareRole", () => {
  it("resolves the owner even when a share row exists", () => {
    const role = resolveShareRole({
      ownerId,
      userId: ownerId,
      userEmail: "owner@example.com",
      shares: shares({ email: "owner@example.com", role: "view" }),
    });
    expect(role).toBe("owner");
  });

  it("grants edit to a matching invited email (case-insensitive)", () => {
    const role = resolveShareRole({
      ownerId,
      userId: viewerId,
      userEmail: "Student@Example.COM",
      shares: shares({ email: "student@example.com", role: "edit" }),
    });
    expect(role).toBe("edit");
  });

  it("grants view to a matching invited email", () => {
    const role = resolveShareRole({
      ownerId,
      userId: viewerId,
      userEmail: "reader@example.com",
      shares: shares({ email: "reader@example.com", role: "view" }),
    });
    expect(role).toBe("view");
  });

  it("keeps access after an email change once the invite was accepted", () => {
    const role = resolveShareRole({
      ownerId,
      userId: viewerId,
      userEmail: "new-address@example.com",
      shares: shares({
        email: "old-address@example.com",
        role: "edit",
        acceptedByUserId: viewerId,
      }),
    });
    expect(role).toBe("edit");
  });

  it("returns null when no owner match and no invite matches", () => {
    const role = resolveShareRole({
      ownerId,
      userId: viewerId,
      userEmail: "stranger@example.com",
      shares: shares({ email: "reader@example.com", role: "edit" }),
    });
    expect(role).toBeNull();
  });

  it("never matches on an empty email", () => {
    const role = resolveShareRole({
      ownerId,
      userId: viewerId,
      userEmail: "   ",
      shares: shares({ email: "", role: "edit" }),
    });
    expect(role).toBeNull();
  });

  it("takes the strongest role when several rows match", () => {
    const role = resolveShareRole({
      ownerId,
      userId: viewerId,
      userEmail: "dual@example.com",
      shares: shares(
        { email: "dual@example.com", role: "view" },
        { email: "dual@example.com", role: "edit", acceptedByUserId: viewerId },
      ),
    });
    expect(role).toBe("edit");
  });

  it("falls back to view for an unknown stored role", () => {
    const role = resolveShareRole({
      ownerId,
      userId: viewerId,
      userEmail: "legacy@example.com",
      shares: shares({ email: "legacy@example.com", role: "admin" }),
    });
    expect(role).toBe("view");
  });
});

describe("share tokens", () => {
  it("converts a UUID to a dashless lowercase token", () => {
    const token = tokenFromUuid("A1B2C3D4-E5F6-4789-ABCD-0123456789EF");
    expect(token).toBe("a1b2c3d4e5f64789abcd0123456789ef");
    expect(token.length).toBe(32);
  });

  it("accepts 16-char legacy tokens and 32-char UUID tokens", () => {
    expect(isShareToken("0123456789abcdef")).toBe(true);
    expect(isShareToken("a1b2c3d4e5f64789abcd0123456789ef")).toBe(true);
  });

  it("rejects short, dashed or non-hex tokens", () => {
    expect(isShareToken("short")).toBe(false);
    expect(isShareToken("01234567-89ab-cdef-0123-456789abcdef")).toBe(false);
    expect(isShareToken("zzzzzzzzzzzzzzzz")).toBe(false);
    expect(isShareToken(null)).toBe(false);
  });

  it("parses route params (including arrays) and trims whitespace", () => {
    expect(parseShareToken("  0123456789abcdef  ")).toBe("0123456789abcdef");
    expect(parseShareToken(["0123456789abcdef", "other"])).toBe("0123456789abcdef");
    expect(parseShareToken("not a token")).toBeNull();
    expect(parseShareToken(undefined)).toBeNull();
  });

  it("builds a share URL without double slashes", () => {
    expect(buildShareUrl("https://app.example.com/", "0123456789abcdef")).toBe(
      "https://app.example.com/share/0123456789abcdef",
    );
  });
});

describe("invite helpers", () => {
  it("normalizes emails (lowercase, trim, de-duplicate, order preserved)", () => {
    expect(normalizeEmail("  A@B.CO ")).toBe("a@b.co");
    expect(normalizeInviteEmails([" A@B.CO", "a@b.co", "c@d.co"])).toEqual(["a@b.co", "c@d.co"]);
  });

  it("validates invite payloads and the 20-email cap", () => {
    const ok = ShareInviteSchema.safeParse({ emails: ["a@b.co"], role: "edit" });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.role).toBe("edit");

    expect(ShareInviteSchema.safeParse({ emails: ["not-an-email"], role: "view" }).success).toBe(false);
    expect(ShareInviteSchema.safeParse({ emails: [], role: "view" }).success).toBe(false);
    expect(ShareInviteSchema.safeParse({ emails: ["a@b.co"], role: "owner" }).success).toBe(false);

    const tooMany = Array.from({ length: MAX_INVITES_PER_REQUEST + 1 }, (_, i) => `user${i}@example.com`);
    expect(ShareInviteSchema.safeParse({ emails: tooMany, role: "view" }).success).toBe(false);
  });

  it("escapes user content in invite emails", () => {
    expect(escapeHtml('<script>"x"</script>')).toBe(
      "&lt;script&gt;&quot;x&quot;&lt;/script&gt;",
    );
    const email = buildInviteEmail({
      notebookTitle: '<img src=x onerror="alert(1)">',
      ownerName: "A & B",
      role: "edit",
      url: "https://app.example.com/share/0123456789abcdef",
    });
    expect(email.subject).toContain('shared "<img src=x onerror="alert(1)">"');
    expect(email.html).not.toContain("<img src=x");
    expect(email.html).toContain("A &amp; B");
    expect(email.text).toContain("Can edit");
  });
});
