import { describe, expect, it } from "vitest";
import {
  createDiscussionListSchema,
  createDiscussionSchema,
  createReplySchema,
} from "@/features/discussions/schemas";

const WS_ID = "11111111-1111-4111-8111-111111111111";
const PROJECT_ID = "22222222-2222-4222-8222-222222222222";
const DISC_ID = "33333333-3333-4333-8333-333333333333";

describe("discussion schemas", () => {
  it("validates discussion creation payloads and rejects empty content", () => {
    expect(
      createDiscussionSchema.safeParse({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        title: "Sprint Kickoff",
        body: "Agenda items here.",
      }).success,
    ).toBe(true);

    expect(
      createDiscussionSchema.safeParse({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        title: " ",
        body: "Body",
      }).success,
    ).toBe(false);
  });

  it("validates list and reply schemas", () => {
    expect(
      createDiscussionListSchema.safeParse({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        name: "Decisions",
      }).success,
    ).toBe(true);

    expect(
      createReplySchema.safeParse({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        discussionId: DISC_ID,
        body: "",
      }).success,
    ).toBe(false);
  });
});
