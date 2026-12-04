import { describe, expect, it } from "vitest";
import {
  ForgotPasswordInputSchema,
  LoginInputSchema,
  PASSWORD_MAX_LENGTH,
  RegisterInputSchema,
  ResetPasswordInputSchema,
  fieldErrorsFromZod,
  resolveNextPath,
  safeNextPath,
} from "@/lib/auth/validation";

describe("auth validation schemas", () => {
  it("accepts a valid login payload and trims the email", () => {
    const parsed = LoginInputSchema.safeParse({ email: "  Student@Example.com ", password: "secret123" });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.email).toBe("Student@Example.com");
  });

  it("rejects invalid emails", () => {
    for (const email of ["", "not-an-email", "a@", "a b@example.com"]) {
      expect(LoginInputSchema.safeParse({ email, password: "secret123" }).success).toBe(false);
    }
  });

  it("requires an 8-128 character password", () => {
    expect(LoginInputSchema.safeParse({ email: "a@b.co", password: "short" }).success).toBe(false);
    expect(LoginInputSchema.safeParse({ email: "a@b.co", password: "12345678" }).success).toBe(true);
    expect(
      LoginInputSchema.safeParse({
        email: "a@b.co",
        password: "x".repeat(PASSWORD_MAX_LENGTH + 1),
      }).success,
    ).toBe(false);
  });

  it("validates register names (2-80 chars, trimmed)", () => {
    const ok = RegisterInputSchema.safeParse({
      name: "  Parvez Rahman  ",
      email: "p@example.com",
      password: "secret123",
    });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.name).toBe("Parvez Rahman");

    expect(
      RegisterInputSchema.safeParse({ name: "A", email: "p@example.com", password: "secret123" })
        .success,
    ).toBe(false);
    expect(
      RegisterInputSchema.safeParse({
        name: "x".repeat(81),
        email: "p@example.com",
        password: "secret123",
      }).success,
    ).toBe(false);
  });

  it("requires a matching password confirmation on reset", () => {
    const mismatch = ResetPasswordInputSchema.safeParse({
      password: "newsecret1",
      confirmPassword: "newsecret2",
    });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(fieldErrorsFromZod(mismatch.error).confirmPassword).toBeTruthy();
    }

    expect(
      ResetPasswordInputSchema.safeParse({ password: "newsecret1", confirmPassword: "newsecret1" })
        .success,
    ).toBe(true);
  });

  it("validates the forgot-password email", () => {
    expect(ForgotPasswordInputSchema.safeParse({ email: "a@b.co" }).success).toBe(true);
    expect(ForgotPasswordInputSchema.safeParse({ email: "nope" }).success).toBe(false);
  });

  it("maps the first error per field", () => {
    const result = LoginInputSchema.safeParse({ email: "", password: "" });
    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = fieldErrorsFromZod(result.error);
      expect(errors.email).toBeTruthy();
      expect(errors.password).toBeTruthy();
      expect(Object.keys(errors).sort()).toEqual(["email", "password"]);
    }
  });
});

describe("safeNextPath", () => {
  it("accepts same-origin paths", () => {
    expect(safeNextPath("/dashboard")).toBe("/dashboard");
    expect(safeNextPath("/share/abc?x=1")).toBe("/share/abc?x=1");
    expect(safeNextPath("  /notebook/123  ")).toBe("/notebook/123");
  });

  it("rejects auth paths to avoid redirect loops", () => {
    expect(safeNextPath("/login")).toBeNull();
    expect(safeNextPath("/register?next=/x")).toBeNull();
    expect(safeNextPath("/reset-password?token=abc")).toBeNull();
    expect(safeNextPath("/login-help")).toBe("/login-help");
  });

  it("rejects absolute, protocol-relative and scheme URLs", () => {
    expect(safeNextPath("https://evil.example")).toBeNull();
    expect(safeNextPath("//evil.example")).toBeNull();
    expect(safeNextPath("javascript:alert(1)")).toBeNull();
    expect(safeNextPath("/\\evil.example")).toBeNull();
    expect(safeNextPath("")).toBeNull();
    expect(safeNextPath(undefined)).toBeNull();
    expect(safeNextPath("dashboard")).toBeNull();
  });

  it("falls back to /dashboard for unsafe values", () => {
    expect(resolveNextPath(undefined)).toBe("/dashboard");
    expect(resolveNextPath("//evil.example")).toBe("/dashboard");
    expect(resolveNextPath("/notebook/1", "/dashboard")).toBe("/notebook/1");
  });
});
