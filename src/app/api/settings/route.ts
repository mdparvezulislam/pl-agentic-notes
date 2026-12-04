import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";

const UpdateSettingsSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  locale: z.enum(["hybrid", "en"]).optional(),
  banglaDigits: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  try {
    const { user } = await requireUser();
    const body = await req.json();
    const input = UpdateSettingsSchema.parse(body);

    const db = getDb();
    const [updated] = await db
      .update(users)
      .set({
        ...(input.name ? { name: input.name } : {}),
        settings: {
          ...user.settings,
          ...(input.locale ? { locale: input.locale } : {}),
          ...(input.banglaDigits !== undefined ? { banglaDigits: input.banglaDigits } : {}),
        },
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();

    return NextResponse.json({ user: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
