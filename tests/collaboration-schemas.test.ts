import { describe, expect, it } from "vitest";
import {
  createCommentSchema,
  isAllowedAttachment,
  MAX_ATTACHMENT_BYTES,
  sanitizeAttachmentFilename,
} from "@/features/collaboration/schemas";

const WS_ID = "11111111-1111-4111-8111-111111111111";
const TASK_ID = "22222222-2222-4222-8222-222222222222";

describe("collaboration schemas & attachment validation", () => {
  it("validates comment body length and trims whitespace", () => {
    expect(
      createCommentSchema.safeParse({ workspaceId: WS_ID, taskId: TASK_ID, body: "   " }).success,
    ).toBe(false);
    expect(
      createCommentSchema.safeParse({ workspaceId: WS_ID, taskId: TASK_ID, body: "a".repeat(4001) })
        .success,
    ).toBe(false);
    const ok = createCommentSchema.safeParse({
      workspaceId: WS_ID,
      taskId: TASK_ID,
      body: "  Looks good  ",
    });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.body).toBe("Looks good");
  });

  it("enforces attachment MIME allow-list and 5 MB limit", () => {
    expect(isAllowedAttachment("application/pdf", 1024)).toBe(true);
    expect(isAllowedAttachment("image/png", MAX_ATTACHMENT_BYTES)).toBe(true);
    expect(isAllowedAttachment("image/png", MAX_ATTACHMENT_BYTES + 1)).toBe(false);
    expect(isAllowedAttachment("application/pdf", 0)).toBe(false);
    expect(isAllowedAttachment("application/x-msdownload", 1024)).toBe(false);
    expect(isAllowedAttachment("text/html", 100)).toBe(false);
  });

  it("sanitizes unsafe attachment filenames", () => {
    expect(sanitizeAttachmentFilename("../../secret file?.pdf")).toBe(
      "..-..-secret-file-.pdf".replace(/^\.+/, ""),
    );
    expect(sanitizeAttachmentFilename("   ")).toBe("attachment");
  });
});
