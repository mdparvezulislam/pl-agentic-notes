import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import {
  getConnectStatus,
  refreshConnection,
} from "@/lib/connect/cloudhike-connect";

/** Returns the safe CloudHike Connect status payload (no tokens). */
export async function GET(req: Request) {
  try {
    const { user } = await requireUser();
    const refresh = new URL(req.url).searchParams.get("refresh") === "1";
    const status = refresh
      ? await refreshConnection(user.id)
      : await getConnectStatus(user.id);

    return NextResponse.json(status, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
