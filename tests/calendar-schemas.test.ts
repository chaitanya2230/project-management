import { describe, expect, it } from "vitest";
import {
  createCalendarEventSchema,
  rescheduleCalendarItemSchema,
} from "@/features/planning/calendar-schemas";

const WS_ID = "11111111-1111-4111-8111-111111111111";
const PROJECT_ID = "22222222-2222-4222-8222-222222222222";
const ITEM_ID = "33333333-3333-4333-8333-333333333333";

describe("calendar schemas", () => {
  it("accepts valid all-day events and rejects inverted date ranges", () => {
    expect(
      createCalendarEventSchema.safeParse({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        title: "Design Freeze",
        isAllDay: true,
        startDate: "2026-07-01",
        endDate: "2026-07-02",
      }).success,
    ).toBe(true);

    expect(
      createCalendarEventSchema.safeParse({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        title: "Bad Dates",
        isAllDay: true,
        startDate: "2026-07-05",
        endDate: "2026-07-01",
      }).success,
    ).toBe(false);
  });

  it("validates start/end times for same-day timed events", () => {
    expect(
      createCalendarEventSchema.safeParse({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        title: "Standup",
        isAllDay: false,
        startDate: "2026-07-01",
        endDate: "2026-07-01",
        startTime: "10:00",
        endTime: "09:30",
      }).success,
    ).toBe(false);

    expect(
      createCalendarEventSchema.safeParse({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        title: "Standup",
        isAllDay: false,
        startDate: "2026-07-01",
        endDate: "2026-07-01",
        startTime: "09:30",
        endTime: "10:00",
        eventTimezone: "America/New_York",
      }).success,
    ).toBe(true);
  });

  it("validates reschedule payloads", () => {
    expect(
      rescheduleCalendarItemSchema.safeParse({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        kind: "event",
        itemId: ITEM_ID,
        targetDate: "2026-07-10",
      }).success,
    ).toBe(true);
  });
});
