/**
 * Zero-dependency client auth form validators and safe redirect path helpers.
 * Mirrors `src/lib/auth/validation.ts` without pulling `zod` into client bundles.
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 80;

export type AuthField = "name" | "email" | "password" | "confirmPassword" | "form";
export type FieldErrors = Partial<Record<AuthField, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const AUTH_PATHS = ["/login", "/register", "/forgot-password", "/reset-password"] as const;

export function validateEmailValue(raw: string): { ok: true; value: string } | { ok: false; error: string } {
  const value = raw.trim();
  if (!value) return { ok: false, error: "Email is required." };
  if (value.length > 254) return { ok: false, error: "Email address is too long." };
  if (!EMAIL_RE.test(value)) return { ok: false, error: "Enter a valid email address." };
  return { ok: true, value };
}

export function validatePasswordValue(raw: string): string | null {
  if (raw.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (raw.length > PASSWORD_MAX_LENGTH) {
    return `Password must be at most ${PASSWORD_MAX_LENGTH} characters.`;
  }
  return null;
}

export function validateNameValue(raw: string): { ok: true; value: string } | { ok: false; error: string } {
  const value = raw.trim();
  if (value.length < NAME_MIN_LENGTH) {
    return { ok: false, error: `Name must be at least ${NAME_MIN_LENGTH} characters.` };
  }
  if (value.length > NAME_MAX_LENGTH) {
    return { ok: false, error: `Name must be at most ${NAME_MAX_LENGTH} characters.` };
  }
  return { ok: true, value };
}

export function safeNextPath(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (value.length === 0 || value.length > 512) return null;
  if (!value.startsWith("/")) return null;
  if (value.startsWith("//")) return null;
  if (value.includes("\\")) return null;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(value)) return null;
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
