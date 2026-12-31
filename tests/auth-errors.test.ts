import { describe, expect, it } from "vitest";
import {
  AUTH_MESSAGES,
  mapLoginError,
  mapPasswordResetError,
  mapRecoveryError,
  mapSignupError,
} from "@/features/auth/errors";

describe("auth error mapping", () => {
  it("returns generic invalid-credentials message on login failures", () => {
    expect(mapLoginError({ message: "Invalid login credentials" })).toBe(
      AUTH_MESSAGES.invalidCredentials,
    );
    expect(mapLoginError({ message: "User not found" })).toBe(AUTH_MESSAGES.invalidCredentials);
  });

  it("handles unconfirmed email and rate limits clearly", () => {
    expect(mapLoginError({ code: "email_not_confirmed" })).toBe(AUTH_MESSAGES.emailNotConfirmed);
    expect(mapLoginError({ status: 429 })).toBe(AUTH_MESSAGES.rateLimited);
    expect(mapSignupError({ code: "over_request_rate_limit" })).toBe(AUTH_MESSAGES.rateLimited);
  });

  it("prevents account enumeration during recovery and signup", () => {
    expect(mapRecoveryError({ message: "User not found" })).toBeNull();
    expect(mapRecoveryError({ status: 429 })).toBe(AUTH_MESSAGES.rateLimited);
    expect(mapSignupError({ code: "user_already_exists" })).not.toMatch(/already exists/i);
  });

  it("maps password reset errors safely without leaking internals", () => {
    expect(mapPasswordResetError({ code: "same_password" })).toMatch(/differs/i);
    expect(mapPasswordResetError({ message: "pg_internal_stack" })).toBe(
      AUTH_MESSAGES.genericError,
    );
  });

  it("distinguishes server/network/API-key failures from invalid credentials", () => {
    expect(mapLoginError({ status: 500, message: "Database error querying schema" })).toBe(
      AUTH_MESSAGES.serviceUnavailable,
    );
    expect(mapLoginError({ message: "fetch failed" })).toBe(AUTH_MESSAGES.serviceUnavailable);
    expect(mapSignupError({ message: "Invalid API key" })).toBe(AUTH_MESSAGES.serviceUnavailable);
  });
});
