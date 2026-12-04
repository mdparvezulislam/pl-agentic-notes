import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError } from "@/lib/errors";
import { log } from "@/lib/log";

export function handleApiError(err: unknown) {
  if (err instanceof AppError) {
    return NextResponse.json(
      { error: { code: err.code, message: err.messageEn, messageBn: err.messageBn } },
      { status: err.status },
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: err.issues[0]?.message ?? "Invalid request payload",
          messageBn: "ইনপুট তথ্য সঠিক নয়। অনুগ্রহ করে আবার যাচাই করুন।",
        },
      },
      { status: 400 },
    );
  }
  log.error("Unhandled API error", {
    error: err instanceof Error ? err.message : String(err),
  });
  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "Internal server error",
        messageBn: "সার্ভারে একটি সমস্যা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",
      },
    },
    { status: 500 },
  );
}
