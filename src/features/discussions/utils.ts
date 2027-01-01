/**
 * Pure utilities for Project Discussions.
 * All text rendering stays strictly React-escaped (no raw HTML, no dangerouslySetInnerHTML).
 */

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function getDiscussionSnippet(body: string, maxLength = 160): string {
  const collapsed = body.replaceAll(/\s+/g, " ").trim();
  if (collapsed.length <= maxLength) return collapsed;
  return `${collapsed.slice(0, maxLength - 1).trimEnd()}…`;
}

export function isDiscussionUnread(
  lastActivityAt: string,
  lastReadAt: string | null,
): boolean {
  if (!lastReadAt) return true;
  const activityMs = new Date(lastActivityAt).getTime();
  const readMs = new Date(lastReadAt).getTime();
  if (Number.isNaN(activityMs) || Number.isNaN(readMs)) return false;
  return activityMs > readMs;
}

/**
 * Extracts mentioned workspace member IDs from @display_name or @firstword tokens.
 * Server RPC re-verifies every returned user ID against workspace_members and private ACL.
 */
export function extractMentionedUserIds(
  body: string,
  members: { userId: string; displayName: string }[],
): string[] {
  if (!body.includes("@") || members.length === 0) return [];
  const lowerBody = body.toLowerCase();
  const matched = new Set<string>();

  for (const member of members) {
    const full = member.displayName.trim().toLowerCase();
    if (!full) continue;
    const escapedFull = full.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const fullPattern = new RegExp(`(?:^|\\s)@${escapedFull}(?=$|[\\s.,!?;:)])`, "i");
    if (fullPattern.test(lowerBody)) {
      matched.add(member.userId);
      continue;
    }

    const compact = full.replaceAll(/\s+/g, "");
    if (compact !== full && compact.length >= 2) {
      const escapedCompact = compact.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const compactPattern = new RegExp(`(?:^|\\s)@${escapedCompact}(?=$|[\\s.,!?;:)])`, "i");
      if (compactPattern.test(lowerBody)) {
        matched.add(member.userId);
      }
    }
  }

  return Array.from(matched).slice(0, 20);
}
