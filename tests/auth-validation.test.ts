import { describe, expect, it } from "vitest";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  sanitizeRedirectPath,
  signInSchema,
  signUpSchema,
  updateProfileSchema,
} from "@/lib/validation/auth";

describe("auth validation schemas", () => {
  it("validates signInSchema", () => {
    expect(
      signInSchema.safeParse({
        email: "  user@example.com ",
        password: "password123",
      }).success,
    ).toBe(true);

    expect(
      signInSchema.safeParse({
        email: "not-an-email",
        password: "password123",
      }).success,
    ).toBe(false);
  });

  it("enforces minimum password length on signUpSchema and normalizes optional displayName", () => {
    const valid = signUpSchema.safeParse({
      email: "user@example.com",
      password: "strongpassword",
      displayName: "   ",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.displayName).toBeUndefined();
    }

    expect(
      signUpSchema.safeParse({
        email: "user@example.com",
        password: "short",
      }).success,
    ).toBe(false);
  });

  it("validates forgotPasswordSchema and matching passwords on resetPasswordSchema", () => {
    expect(
      forgotPasswordSchema.safeParse({ email: "user@example.com" }).success,
    ).toBe(true);

    expect(
      resetPasswordSchema.safeParse({
        password: "newpassword1",
        confirmPassword: "newpassword2",
      }).success,
    ).toBe(false);

    expect(
      resetPasswordSchema.safeParse({
        password: "newpassword1",
        confirmPassword: "newpassword1",
      }).success,
    ).toBe(true);
  });

  it("validates updateProfileSchema currency and IANA timezone", () => {
    const valid = updateProfileSchema.safeParse({
      display_name: " Priya ",
      preferred_currency: "inr",
      timezone: "Asia/Kolkata",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.display_name).toBe("Priya");
      expect(valid.data.preferred_currency).toBe("INR");
    }

    expect(
      updateProfileSchema.safeParse({
        display_name: "Priya",
        preferred_currency: "US",
        timezone: "UTC",
      }).success,
    ).toBe(false);

    expect(
      updateProfileSchema.safeParse({
        display_name: "Priya",
        preferred_currency: "INR",
        timezone: "Invalid/Zone_Name",
      }).success,
    ).toBe(false);
  });

  it("sanitizes redirect paths to prevent open redirects", () => {
    expect(sanitizeRedirectPath("/dashboard")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/settings?tab=profile")).toBe(
      "/settings?tab=profile",
    );
    expect(sanitizeRedirectPath("https://evil.example/phish")).toBe(
      "/dashboard",
    );
    expect(sanitizeRedirectPath("//evil.example")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/\\evil.example")).toBe("/dashboard");
    expect(sanitizeRedirectPath(undefined)).toBe("/dashboard");
  });
});
