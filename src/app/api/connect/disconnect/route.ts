import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import {
  disconnectConnection,
  getConnectStatus,
} from "@/lib/connect/cloudhike-connect";

/** Revokes the local CloudHike token; the user can also revoke it in CloudHike. */
export async function POST() {
  try {
    const { user } = await requireUser();
    await disconnectConnection(user.id);
    const status = await getConnectStatus(user.id);
    return NextResponse.json({ ok: true, status });
  } catch (err) {
    return handleApiError(err);
  }
}
