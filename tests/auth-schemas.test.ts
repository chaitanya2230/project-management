import { describe, expect, it } from "vitest";
import {
  extractFieldErrors,
  forgotPasswordSchema,
  getPasswordStrength,
  loginSchema,
  profileSchema,
  resetPasswordSchema,
  signupSchema,
} from "@/features/auth/schemas";

describe("auth validation schemas", () => {
  it("validates login credentials and normalizes email", () => {
    const ok = loginSchema.safeParse({ email: "  USER@Example.com ", password: "secret" });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.email).toBe("user@example.com");
    }

    const bad = loginSchema.safeParse({ email: "not-an-email", password: "" });
    expect(bad.success).toBe(false);
    if (!bad.success) {
      const errors = extractFieldErrors(bad.error);
      expect(errors.email).toBeDefined();
      expect(errors.password).toBeDefined();
    }
  });

  it("validates signup password strength and password confirmation", () => {
    const mismatch = signupSchema.safeParse({
      displayName: "Alex",
      email: "alex@example.com",
      password: "Password1",
      confirmPassword: "Password2",
    });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(extractFieldErrors(mismatch.error).confirmPassword).toBe("Passwords do not match.");
    }

    const weak = signupSchema.safeParse({
      displayName: "Alex",
      email: "alex@example.com",
      password: "short",
      confirmPassword: "short",
    });
    expect(weak.success).toBe(false);

    const valid = signupSchema.safeParse({
      displayName: "  Alex Rivera  ",
      email: "alex@example.com",
      password: "Password1",
      confirmPassword: "Password1",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.displayName).toBe("Alex Rivera");
    }
  });

  it("computes password strength guidance accurately", () => {
    expect(getPasswordStrength("").score).toBe(0);
    expect(getPasswordStrength("abc").label).toBe("Weak");
    expect(getPasswordStrength("abcdefgh").label).toBe("Fair");
    expect(getPasswordStrength("Password1").label).toBe("Good");
    expect(getPasswordStrength("StrongPass123!").label).toBe("Strong");
  });

  it("validates forgot password and reset password schemas", () => {
    expect(forgotPasswordSchema.safeParse({ email: "bad" }).success).toBe(false);
    expect(forgotPasswordSchema.safeParse({ email: "user@example.com" }).success).toBe(true);

    const resetBad = resetPasswordSchema.safeParse({
      password: "Password1",
      confirmPassword: "Different1",
    });
    expect(resetBad.success).toBe(false);

    const resetOk = resetPasswordSchema.safeParse({
      password: "Password1",
      confirmPassword: "Password1",
    });
    expect(resetOk.success).toBe(true);
  });

  it("validates profiles and blocks non-https avatar URLs", () => {
    const emptyAvatar = profileSchema.safeParse({ displayName: "Sam", avatarUrl: "   " });
    expect(emptyAvatar.success).toBe(true);
    if (emptyAvatar.success) {
      expect(emptyAvatar.data.avatarUrl).toBeNull();
    }

    const httpsAvatar = profileSchema.safeParse({
      displayName: "Sam",
      avatarUrl: "https://example.com/sam.png",
    });
    expect(httpsAvatar.success).toBe(true);

    expect(
      profileSchema.safeParse({ displayName: "Sam", avatarUrl: "http://example.com/a.png" })
        .success,
    ).toBe(false);
    expect(
      profileSchema.safeParse({ displayName: "Sam", avatarUrl: "javascript:alert(1)" }).success,
    ).toBe(false);
    expect(profileSchema.safeParse({ displayName: "   ", avatarUrl: "" }).success).toBe(false);
    expect(profileSchema.safeParse({ displayName: "a".repeat(81), avatarUrl: "" }).success).toBe(
      false,
    );
  });
});
