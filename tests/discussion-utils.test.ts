import { describe, expect, it } from "vitest";
import {
  extractMentionedUserIds,
  getDiscussionSnippet,
  isDiscussionUnread,
  isSafeHttpUrl,
} from "@/features/discussions/utils";

const ALICE_ID = "11111111-1111-4111-8111-111111111111";
const BOB_ID = "22222222-2222-4222-8222-222222222222";

describe("discussion utilities", () => {
  it("allows only http/https URLs and blocks javascript/data schemes", () => {
    expect(isSafeHttpUrl("https://example.com/doc")).toBe(true);
    expect(isSafeHttpUrl("http://localhost:3000")).toBe(true);
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeHttpUrl("not a url")).toBe(false);
  });

  it("truncates snippets cleanly and collapses whitespace", () => {
    expect(getDiscussionSnippet("Hello\n\nworld   test", 50)).toBe("Hello world test");
    expect(getDiscussionSnippet("a".repeat(200), 40).length).toBeLessThanOrEqual(40);
  });

  it("computes unread state from lastActivityAt vs lastReadAt", () => {
    expect(isDiscussionUnread("2026-06-02T10:00:00Z", null)).toBe(true);
    expect(isDiscussionUnread("2026-06-02T10:00:00Z", "2026-06-02T09:00:00Z")).toBe(true);
    expect(isDiscussionUnread("2026-06-02T08:00:00Z", "2026-06-02T09:00:00Z")).toBe(false);
  });

  it("extracts @mentions for matching workspace members only", () => {
    const members = [
      { userId: ALICE_ID, displayName: "Alice Rao" },
      { userId: BOB_ID, displayName: "Bob" },
    ];
    expect(extractMentionedUserIds("Hey @Alice Rao and @bob, check this!", members)).toEqual([
      ALICE_ID,
      BOB_ID,
    ]);
    expect(extractMentionedUserIds("No mention email bob@example.com", members)).toEqual([]);
  });
});
