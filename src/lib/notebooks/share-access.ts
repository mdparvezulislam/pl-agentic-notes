/**
 * Pure sharing rules for notebooks.
 *
 * This module intentionally has **no** DB / `server-only` imports so the route
 * handlers, the public share page and the unit tests all evaluate the same
 * logic. Database lookups live in `access.ts`.
 */
import { z } from "zod";

export const SHARE_ROLES = ["view", "edit"] as const;
export type CollaboratorRole = (typeof SHARE_ROLES)[number];
/** Effective role of a viewer: the owner, an editor or a reader. */
export type ShareRole = "owner" | CollaboratorRole;
export type SharePermission = "private" | "view" | "edit";

export const CollaboratorRoleSchema = z.enum(SHARE_ROLES);
export const SharePermissionSchema = z.enum(["private", "view", "edit"]);

/** Legacy tokens were 16 hex chars; new ones are a dashless UUID (32 hex). */
export const SHARE_TOKEN_MIN_LENGTH = 16;
export const SHARE_TOKEN_MAX_LENGTH = 64;
export const MAX_INVITES_PER_REQUEST = 20;
export const SHARE_TOKEN_PATTERN = /^[a-f0-9]{16,64}$/i;

export const inviteEmailSchema = z
  .string()
  .trim()
  .min(3, "Enter an email address.")
  .max(254, "Email address is too long.")
  .email("Enter a valid email address.");

export const InviteEmailsSchema = z
  .array(inviteEmailSchema)
  .min(1, "Add at least one email address.")
  .max(MAX_INVITES_PER_REQUEST, `Invite at most ${MAX_INVITES_PER_REQUEST} people at a time.`);

export const ShareInviteSchema = z.object({
  emails: InviteEmailsSchema,
  role: CollaboratorRoleSchema.default("view"),
});

export const SharePermissionUpdateSchema = z.object({
  permission: SharePermissionSchema,
});

export interface ShareRowLike {
  invitedEmail: string;
  role: string;
  acceptedByUserId?: string | null;
}

export interface ResolveShareRoleInput {
  ownerId: string;
  userId: string;
  userEmail: string;
  shares: readonly ShareRowLike[];
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Lowercase, trim and de-duplicate while keeping the original order. */
export function normalizeInviteEmails(emails: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of emails) {
    const email = normalizeEmail(raw);
    if (!email || seen.has(email)) continue;
    seen.add(email);
    out.push(email);
  }
  return out;
}

export function normalizeCollaboratorRole(role: string): CollaboratorRole {
  return role === "edit" ? "edit" : "view";
}

/**
 * Resolve the effective role for a user. A share row grants access when it
 * targets the user's current email **or** has already been accepted by that
 * user id (so a later email change does not silently revoke access).
 * When several rows match, the strongest role wins.
 */
export function resolveShareRole(input: ResolveShareRoleInput): ShareRole | null {
  if (!input.userId) return null;
  if (input.ownerId === input.userId) return "owner";

  const email = normalizeEmail(input.userEmail);
  let best: CollaboratorRole | null = null;

  for (const share of input.shares) {
    const emailMatch = email.length > 0 && normalizeEmail(share.invitedEmail) === email;
    const acceptedMatch = Boolean(
      share.acceptedByUserId && share.acceptedByUserId === input.userId,
    );
    if (!emailMatch && !acceptedMatch) continue;

    const role = normalizeCollaboratorRole(share.role);
    if (role === "edit") {
      best = "edit";
      break;
    }
    best = "view";
  }

  return best;
}

export function roleCanRead(role: ShareRole | null): boolean {
  return role !== null;
}

export function roleCanWrite(role: ShareRole | null): boolean {
  return role === "owner" || role === "edit";
}

/** `crypto.randomUUID()` → 32 lowercase hex chars (no dashes). */
export function tokenFromUuid(uuid: string): string {
  return uuid.replace(/-/g, "").toLowerCase();
}

export function generateShareToken(): string {
  const uuid = globalThis.crypto?.randomUUID();
  if (!uuid) throw new Error("crypto.randomUUID is not available in this runtime.");
  return tokenFromUuid(uuid);
}

export function isShareToken(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length >= SHARE_TOKEN_MIN_LENGTH &&
    value.length <= SHARE_TOKEN_MAX_LENGTH &&
    SHARE_TOKEN_PATTERN.test(value)
  );
}

export function parseShareToken(raw: string | string[] | undefined | null): string | null {
  const candidate = Array.isArray(raw) ? raw[0] : raw;
  if (typeof candidate !== "string") return null;
  const token = candidate.trim();
  return isShareToken(token) ? token : null;
}

export function buildShareUrl(appUrl: string, token: string): string {
  const base = appUrl.trim().replace(/\/+$/, "");
  return `${base}/share/${token}`;
}

/** Workspace fallback for private notebooks (requires sign-in + ACL match). */
export function buildWorkspaceUrl(appUrl: string, notebookId: string): string {
  const base = appUrl.trim().replace(/\/+$/, "");
  return `${base}/notebook/${notebookId}`;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface InviteEmailInput {
  notebookTitle: string;
  ownerName: string;
  role: CollaboratorRole;
  url: string;
  brandName?: string;
}

/**
 * Plain, dependency-free invite email. Text is always escaped; the URL is
 * validated by the caller (APP_URL + token) before it reaches this helper.
 */
/**
 * Email clients do not support CSS custom properties, so the inline colours in
 * this template mirror `src/styles/tokens.css`.
 */
export function buildInviteEmail(input: InviteEmailInput): {
  subject: string;
  html: string;
  text: string;
} {
  const brand = input.brandName ?? "PL Agentic Notebook";
  const title = escapeHtml(input.notebookTitle);
  const owner = escapeHtml(input.ownerName);
  const url = escapeHtml(input.url);
  const roleLabel = input.role === "edit" ? "Can edit" : "Read only";
  const roleBn = input.role === "edit" ? "সম্পাদনা করতে পারবেন" : "শুধু পড়তে পারবেন";

  const subject = `${input.ownerName} shared "${input.notebookTitle}" with you`
    .replace(/[\r\n]+/g, " ")
    .trim();
  const text = [
    `${input.ownerName} invited you to "${input.notebookTitle}" on ${brand}.`,
    `Access: ${roleLabel} (${roleBn})`,
    `Open: ${input.url}`,
    "If you were not expecting this invitation you can ignore this email.",
  ].join("\n");

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#fbf7ee;padding:24px;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#1b1712;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e6ddce;border-radius:16px;">
      <tr>
        <td style="padding:24px 24px 8px;">
          <p style="margin:0;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#7a7064;">${escapeHtml(brand)}</p>
          <h1 style="margin:12px 0 0;font-size:20px;line-height:1.35;">${owner} shared a notebook with you</h1>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 24px 0;">
          <div style="border:1px solid #e6ddce;border-radius:10px;padding:16px;background:#fbf7ee;">
            <p style="margin:0;font-size:16px;font-weight:600;">${title}</p>
            <p style="margin:8px 0 0;font-size:13px;color:#4a4239;">Access: <strong>${roleLabel}</strong> · <span lang="bn">${roleBn}</span></p>
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding:20px 24px 8px;">
          <a href="${url}" style="display:inline-block;background:#d98324;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 20px;border-radius:10px;">Open notebook</a>
        </td>
      </tr>
      <tr>
        <td style="padding:8px 24px 24px;">
          <p style="margin:0;font-size:12px;color:#7a7064;line-height:1.7;">If the button does not work, copy this link:<br /><span style="word-break:break-all;color:#4a4239;">${url}</span></p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, html, text };
}
