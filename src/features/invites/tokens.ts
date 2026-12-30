import { createHash, randomBytes } from "node:crypto";

/**
 * Generates a high-entropy 32-byte URL-safe raw invite token.
 * Never store or log the raw token; persist only its SHA-256 hash.
 */
export function generateInviteToken(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * Computes lowercase 64-character hex SHA-256 hash of a raw invite token.
 */
export function hashInviteToken(rawToken: string): string {
  return createHash("sha256").update(rawToken, "utf8").digest("hex");
}

export function isPlausibleRawToken(rawToken: string): boolean {
  return /^[A-Za-z0-9_-]{32,128}$/.test(rawToken);
}

export type InviteComputedStatus = "active" | "used" | "expired" | "revoked";

export function getInviteComputedStatus(
  invite: {
    revoked_at: string | null;
    use_count: number;
    max_uses: number;
    expires_at: string;
  },
  now: Date = new Date(),
): InviteComputedStatus {
  if (invite.revoked_at) return "revoked";
  if (invite.use_count >= invite.max_uses) return "used";
  if (new Date(invite.expires_at).getTime() <= now.getTime()) return "expired";
  return "active";
}
