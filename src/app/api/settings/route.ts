import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import { AppError } from "@/lib/errors";

const NotificationsSchema = z
  .object({
    product: z.boolean().optional(),
    ai: z.boolean().optional(),
    billing: z.boolean().optional(),
    weeklyDigest: z.boolean().optional(),
  })
  .default({});

const ToolSettingSchema = z.object({
  color: z.string().max(40).optional(),
  strokeWidth: z.number().min(0).max(64).optional(),
  opacity: z.number().min(0).max(1).optional(),
});

const DocumentProfileSchema = z.object({
  fullNameBn: z.string().trim().max(120).optional(),
  fullNameEn: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().max(160).optional(),
  address: z.string().trim().max(260).optional(),
  organization: z.string().trim().max(160).optional(),
  designation: z.string().trim().max(120).optional(),
  guardianName: z.string().trim().max(120).optional(),
});

const UpdateSettingsSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  locale: z.enum(["hybrid", "en"]).optional(),
  theme: z.enum(["light", "dark", "system"]).optional(),
  banglaDigits: z.boolean().optional(),
  reduceMotion: z.boolean().optional(),
  notifications: NotificationsSchema.optional(),
  whatsNewSeenAt: z.string().trim().max(40).optional(),
  toolSettings: z.record(z.string(), ToolSettingSchema).optional(),
  documentProfile: DocumentProfileSchema.optional(),
});

const DeleteAccountSchema = z.object({
  confirm: z.literal("DELETE"),
});

/**
 * Persists the subset of `users.settings` the settings page and What's New
 * dialog own. Unknown keys are stripped by zod rather than trusted.
 */
export async function PATCH(req: Request) {
  try {
    const { user } = await requireUser();
    const body: unknown = await req.json();
    const input = UpdateSettingsSchema.parse(body);

    const mergedNotifications =
      input.notifications !== undefined
        ? { ...user.settings.notifications, ...input.notifications }
        : user.settings.notifications;

    const mergedToolSettings =
      input.toolSettings !== undefined
        ? { ...user.settings.toolSettings, ...input.toolSettings }
        : user.settings.toolSettings;

    const mergedDocumentProfile =
      input.documentProfile !== undefined
        ? { ...user.settings.documentProfile, ...input.documentProfile }
        : user.settings.documentProfile;

    const [updated] = await getDb()
      .update(users)
      .set({
        ...(input.name ? { name: input.name } : {}),
        settings: {
          ...user.settings,
          ...(input.locale ? { locale: input.locale } : {}),
          ...(input.theme ? { theme: input.theme } : {}),
          ...(input.banglaDigits !== undefined ? { banglaDigits: input.banglaDigits } : {}),
          ...(input.reduceMotion !== undefined ? { reduceMotion: input.reduceMotion } : {}),
          ...(input.whatsNewSeenAt ? { whatsNewSeenAt: input.whatsNewSeenAt } : {}),
          ...(mergedNotifications ? { notifications: mergedNotifications } : {}),
          ...(mergedToolSettings ? { toolSettings: mergedToolSettings } : {}),
          ...(mergedDocumentProfile ? { documentProfile: mergedDocumentProfile } : {}),
        },
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();

    return NextResponse.json({
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        image: updated.image,
        plan: updated.plan,
        settings: updated.settings,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * Deletes the account and everything owned by it (database FKs cascade).
 * Requires the explicit `{ confirm: "DELETE" }` body as a safety gate.
 */
export async function DELETE(req: Request) {
  try {
    const { user } = await requireUser();
    const body: unknown = await req.json().catch(() => null);
    DeleteAccountSchema.parse(body);

    if (user.role === "admin") {
      throw new AppError({
        code: "ADMIN_DELETE_BLOCKED",
        status: 403,
        messageBn: "অ্যাডমিন অ্যাকাউন্ট এই পেজ থেকে ডিলিট করা যাবে না।",
        messageEn: "Admin accounts cannot be deleted from settings.",
      });
    }

    const db = getDb();
    await db.delete(users).where(eq(users.id, user.id));

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
