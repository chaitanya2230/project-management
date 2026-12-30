import { describe, expect, it } from "vitest";
import {
  generateInviteToken,
  getInviteComputedStatus,
  hashInviteToken,
  isPlausibleRawToken,
} from "@/features/invites/tokens";

describe("invite token helpers", () => {
  it("generates unique high-entropy URL-safe tokens and hashes deterministically", () => {
    const tokenA = generateInviteToken();
    const tokenB = generateInviteToken();

    expect(tokenA).not.toBe(tokenB);
    expect(isPlausibleRawToken(tokenA)).toBe(true);

    const hashA1 = hashInviteToken(tokenA);
    const hashA2 = hashInviteToken(tokenA);
    expect(hashA1).toBe(hashA2);
    expect(hashA1).toMatch(/^[0-9a-f]{64}$/);
    expect(hashA1).not.toBe(tokenA);
  });

  it("rejects malformed raw tokens", () => {
    expect(isPlausibleRawToken("short")).toBe(false);
    expect(isPlausibleRawToken("bad token with spaces and symbols!!!")).toBe(false);
  });

  it("computes invite status precedence accurately", () => {
    const now = new Date("2026-12-30T12:00:00Z");
    const future = "2027-01-06T12:00:00Z";
    const past = "2026-12-29T12:00:00Z";

    expect(
      getInviteComputedStatus(
        { revoked_at: null, use_count: 0, max_uses: 1, expires_at: future },
        now,
      ),
    ).toBe("active");

    expect(
      getInviteComputedStatus(
        { revoked_at: null, use_count: 1, max_uses: 1, expires_at: future },
        now,
      ),
    ).toBe("used");

    expect(
      getInviteComputedStatus(
        { revoked_at: null, use_count: 0, max_uses: 1, expires_at: past },
        now,
      ),
    ).toBe("expired");

    expect(
      getInviteComputedStatus(
        { revoked_at: "2026-12-30T10:00:00Z", use_count: 1, max_uses: 1, expires_at: past },
        now,
      ),
    ).toBe("revoked");
  });
});
