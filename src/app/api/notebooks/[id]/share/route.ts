import { NextResponse } from "next/server";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { notebookShares, notebooks, users } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { getEnv } from "@/lib/env";
import { getNotebookOwner } from "@/lib/notebooks/access";
import {
  ShareInviteSchema,
  SharePermissionUpdateSchema,
  buildInviteEmail,
  buildShareUrl,
  buildWorkspaceUrl,
  generateShareToken,
  inviteEmailSchema,
  normalizeEmail,
  normalizeInviteEmails,
} from "@/lib/notebooks/share-access";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { handleApiError } from "@/lib/api-response";
import { AppError } from "@/lib/errors";

export const dynamic = "force-dynamic";

interface CollaboratorDto {
  id: string;
  email: string;
  /** Kept alongside `email` so older clients and docs keep working. */
  invitedEmail: string;
  role: "view" | "edit";
  acceptedAt: string | null;
  invitedAt: string;
}

function shareUrlFor(token: string | null): string | null {
  if (!token) return null;
  return buildShareUrl(getEnv().APP_URL, token);
}

async function loadCollaborators(notebookId: string): Promise<CollaboratorDto[]> {
  const rows = await getDb()
    .select()
    .from(notebookShares)
    .where(eq(notebookShares.notebookId, notebookId))
    .orderBy(asc(notebookShares.createdAt));

  return rows.map((row) => ({
    id: row.id,
    email: row.invitedEmail,
    invitedEmail: row.invitedEmail,
    role: row.role === "edit" ? "edit" : "view",
    acceptedAt: row.acceptedAt ? row.acceptedAt.toISOString() : null,
    invitedAt: row.createdAt.toISOString(),
  }));
}

function shareState(notebook: {
  id: string;
  title: string;
  shareToken: string | null;
  sharePermission: string;
}, collaborators: CollaboratorDto[]) {
  return {
    notebookId: notebook.id,
    title: notebook.title,
    shareToken: notebook.shareToken,
    sharePermission:
      notebook.sharePermission === "view" || notebook.sharePermission === "edit"
        ? notebook.sharePermission
        : ("private" as const),
    shareUrl: shareUrlFor(notebook.shareToken),
    collaborators,
    emailConfigured: isEmailConfigured(),
  };
}

/** GET → current share settings + collaborator list. Owner only. */
export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireUser();
    const { id } = await context.params;
    const { notebook } = await getNotebookOwner(user.id, id);
    const collaborators = await loadCollaborators(id);
    return NextResponse.json(shareState(notebook, collaborators));
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * POST → invite one or more email addresses.
 * Body: `{ emails: string[], role: "view" | "edit" }` (max 20 emails).
 * All owner-only. When an email already belongs to an account the invite is
 * linked to that account immediately so access works without a click-through.
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireUser();
    const { id } = await context.params;
    const { notebook } = await getNotebookOwner(user.id, id);

    const body = await req.json();
    const input = ShareInviteSchema.parse(body);
    const emails = normalizeInviteEmails(input.emails);

    if (emails.length === 0) {
      throw new AppError({
        code: "INVITE_EMAIL_REQUIRED",
        status: 400,
        messageBn: "অন্তত একটি ইমেইল ঠিকানা দিন।",
        messageEn: "Add at least one email address.",
      });
    }

    const db = getDb();
    // Emails are unique but stored with whatever case the account used, so
    // match case-insensitively against the normalised invite list.
    const matchedUsers = await db
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(inArray(sql`lower(${users.email})`, emails));
    const userIdByEmail = new Map(matchedUsers.map((row) => [normalizeEmail(row.email), row.id]));

    for (const email of emails) {
      const matchedUserId = userIdByEmail.get(email) ?? null;
      const conflictSet = {
        role: input.role,
        updatedAt: new Date(),
        ...(matchedUserId ? { acceptedByUserId: matchedUserId } : {}),
      };

      await db
        .insert(notebookShares)
        .values({
          id: crypto.randomUUID(),
          notebookId: id,
          invitedEmail: email,
          role: input.role,
          invitedBy: user.id,
          acceptedByUserId: matchedUserId,
        })
        .onConflictDoUpdate({
          target: [notebookShares.notebookId, notebookShares.invitedEmail],
          set: conflictSet,
        });
    }

    // Invite link: public share URL when the link is enabled, otherwise the
    // workspace URL (the invited account still gets access through the ACL).
    const shareUrl = shareUrlFor(notebook.shareToken);
    const workspaceUrl = buildWorkspaceUrl(getEnv().APP_URL, notebook.id);
    const inviteUrl = notebook.sharePermission !== "private" && shareUrl ? shareUrl : workspaceUrl;

    let emailSent = false;
    let emailError: string | null = null;
    if (isEmailConfigured()) {
      const email = buildInviteEmail({
        notebookTitle: notebook.title,
        ownerName: user.name,
        role: input.role,
        url: inviteUrl,
      });
      const results = await Promise.all(
        emails.map((to) => sendEmail({ to, subject: email.subject, html: email.html, text: email.text })),
      );
      emailSent = results.every((result) => result.sent);
      if (!emailSent) {
        emailError = results.find((result) => result.error)?.error ?? "PROVIDER_ERROR";
      }
    }

    const collaborators = await loadCollaborators(id);
    return NextResponse.json({
      ...shareState(notebook, collaborators),
      invited: emails,
      emailSent,
      emailError,
      // Honest UI: when no mail service is wired the dialog must show
      // "Copy invite link" instead of pretending an email was delivered.
      copyInviteLink: !emailSent,
      inviteUrl,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * PATCH → change link permission. `private` revokes the public link and clears
 * the token; enabling sharing creates (or rotates) a fresh token.
 */
export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireUser();
    const { id } = await context.params;
    const { notebook } = await getNotebookOwner(user.id, id);

    const body = await req.json();
    const input = SharePermissionUpdateSchema.parse(body);

    let shareToken = notebook.shareToken;
    if (input.permission === "private") {
      shareToken = null;
    } else if (notebook.sharePermission === "private" || !shareToken) {
      // Re-enabling must invalidate old links.
      shareToken = generateShareToken();
    }

    const db = getDb();
    const [updated] = await db
      .update(notebooks)
      .set({
        sharePermission: input.permission,
        shareToken,
        updatedAt: new Date(),
      })
      .where(and(eq(notebooks.id, id), eq(notebooks.userId, user.id)))
      .returning();

    const collaborators = await loadCollaborators(id);
    return NextResponse.json(shareState(updated, collaborators));
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * DELETE → `?email=` removes one collaborator; without `email` sharing is
 * disabled (permission private + token cleared).
 */
export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireUser();
    const { id } = await context.params;
    await getNotebookOwner(user.id, id);

    const url = new URL(req.url);
    const rawEmail = url.searchParams.get("email");

    const db = getDb();

    if (rawEmail) {
      const email = normalizeEmail(inviteEmailSchema.parse(rawEmail));
      await db
        .delete(notebookShares)
        .where(
          and(eq(notebookShares.notebookId, id), eq(notebookShares.invitedEmail, email)),
        );
      const [notebook] = await db.select().from(notebooks).where(eq(notebooks.id, id)).limit(1);
      const collaborators = await loadCollaborators(id);
      return NextResponse.json({ ...shareState(notebook, collaborators), removedEmail: email });
    }

    const [updated] = await db
      .update(notebooks)
      .set({ sharePermission: "private", shareToken: null, updatedAt: new Date() })
      .where(and(eq(notebooks.id, id), eq(notebooks.userId, user.id)))
      .returning();

    const collaborators = await loadCollaborators(id);
    return NextResponse.json(shareState(updated, collaborators));
  } catch (err) {
    return handleApiError(err);
  }
}
