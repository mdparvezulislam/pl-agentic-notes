/**
 * Client-safe auth form contracts. Shared by `auth-form.tsx` and the auth
 * pages so client validation and server redirects stay in sync, and by the
 * unit tests (no `server-only` import here).
 */
import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 80;

export const authEmailSchema = z
  .string()
  .trim()
  .min(1, "Email is required.")
  .max(254, "Email address is too long.")
  .email("Enter a valid email address.");

export const authPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(PASSWORD_MAX_LENGTH, `Password must be at most ${PASSWORD_MAX_LENGTH} characters.`);

export const authNameSchema = z
  .string()
  .trim()
  .min(NAME_MIN_LENGTH, `Name must be at least ${NAME_MIN_LENGTH} characters.`)
  .max(NAME_MAX_LENGTH, `Name must be at most ${NAME_MAX_LENGTH} characters.`);

export const LoginInputSchema = z.object({
  email: authEmailSchema,
  password: authPasswordSchema,
});

export const RegisterInputSchema = z.object({
  name: authNameSchema,
  email: authEmailSchema,
  password: authPasswordSchema,
});

export const ForgotPasswordInputSchema = z.object({
  email: authEmailSchema,
});

export const ResetPasswordInputSchema = z
  .object({
    password: authPasswordSchema,
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export type AuthField = "name" | "email" | "password" | "confirmPassword" | "form";
export type FieldErrors = Partial<Record<AuthField, string>>;

/** First error per field, keyed by the top-level field name. */
export function fieldErrorsFromZod(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key !== "string") continue;
    if (!(key in out)) out[key as AuthField] = issue.message;
  }
  return out;
}

const AUTH_PATHS = ["/login", "/register", "/forgot-password", "/reset-password"] as const;

/**
 * Only allow same-origin, path-relative redirects. Blocks `//evil.com`,
 * `https://evil.com`, `/\evil.com` and control characters used for header
 * injection. Returns `null` for anything unsafe.
 */
export function safeNextPath(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (value.length === 0 || value.length > 512) return null;
  if (!value.startsWith("/")) return null;
  if (value.startsWith("//")) return null;
  if (value.includes("\\")) return null;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(value)) return null;
  // Never bounce back into the auth pages (avoids sign-in ↔ dashboard loops).
  const pathname = value.split("?")[0].split("#")[0];
  if (AUTH_PATHS.some((authPath) => pathname === authPath)) return null;
  return value;
}

export function resolveNextPath(
  raw: string | null | undefined,
  fallback = "/dashboard",
): string {
  return safeNextPath(raw) ?? fallback;
}
