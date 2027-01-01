import { describe, expect, it } from "vitest";
import {
  computeShiftedEventDates,
  filterCalendarItems,
  formatTimestampInTimezone,
  getMonthGridDates,
  getWeekDates,
  itemOccursOnDate,
  resolveSafeTimezone,
  shiftAnchorDate,
  zonedDateTimeToUtcIso,
  type CalendarEventEntry,
  type CalendarMilestoneEntry,
  type CalendarTaskEntry,
} from "@/features/planning/calendar-utils";

describe("calendar utilities (timezone & DST safe)", () => {
  it("falls back safely to UTC for invalid timezone strings", () => {
    expect(resolveSafeTimezone("Mars/Olympus")).toBe("UTC");
    expect(resolveSafeTimezone("Asia/Kolkata")).toBe("Asia/Kolkata");
    expect(resolveSafeTimezone("")).toBe("UTC");
  });

  it("handles DST transitions and half-hour offsets accurately", () => {
    // Before US spring-forward (EST = UTC-5)
    const winterUtc = zonedDateTimeToUtcIso("2026-03-07", "09:00", "America/New_York");
    expect(winterUtc).toBe("2026-03-07T14:00:00.000Z");

    // After US spring-forward (EDT = UTC-4)
    const summerUtc = zonedDateTimeToUtcIso("2026-03-09", "09:00", "America/New_York");
    expect(summerUtc).toBe("2026-03-09T13:00:00.000Z");

    // IST (UTC+5:30)
    const istUtc = zonedDateTimeToUtcIso("2026-06-15", "10:30", "Asia/Kolkata");
    expect(istUtc).toBe("2026-06-15T05:00:00.000Z");

    const backToIst = formatTimestampInTimezone(istUtc!, "Asia/Kolkata");
    expect(backToIst.date).toBe("2026-06-15");
    expect(backToIst.time).toBe("10:30");
  });

  it("shifts months safely without day overflow and computes week/month grids", () => {
    expect(shiftAnchorDate("2026-01-31", "month", 1)).toBe("2026-02-01");
    expect(shiftAnchorDate("2026-03-10", "week", 1)).toBe("2026-03-17");
    expect(getWeekDates("2026-03-10")).toHaveLength(7);
    expect(getMonthGridDates("2026-02-01").length % 7).toBe(0);
  });

  it("evaluates multi-day spans and timezone-projected timed events accurately", () => {
    const timedEvent: CalendarEventEntry = {
      id: "ev-1",
      kind: "event",
      workspaceId: "ws",
      projectId: "p1",
      projectName: "Alpha",
      projectStatus: "active",
      title: "Late Sync",
      description: null,
      isAllDay: false,
      startDate: "2026-06-15",
      endDate: "2026-06-15",
      startAt: "2026-06-15T22:00:00.000Z", // 2026-06-16 03:30 IST
      endAt: "2026-06-15T23:00:00.000Z",
      eventTimezone: "UTC",
      location: null,
      createdBy: "u1",
      creatorName: "Alice",
      participantIds: [],
      participants: [],
    };

    expect(itemOccursOnDate(timedEvent, "2026-06-15", "UTC")).toBe(true);
    expect(itemOccursOnDate(timedEvent, "2026-06-16", "Asia/Kolkata")).toBe(true);
    expect(itemOccursOnDate(timedEvent, "2026-06-15", "Asia/Kolkata")).toBe(false);
  });

  it("preserves duration when shifting event dates", () => {
    const shifted = computeShiftedEventDates({
      oldStartDate: "2026-05-01",
      oldEndDate: "2026-05-04",
      targetStartDate: "2026-05-10",
    });
    expect(shifted.startDate).toBe("2026-05-10");
    expect(shifted.endDate).toBe("2026-05-13");
    expect(shifted.deltaDays).toBe(9);
  });

  it("filters unified calendar items by kind, assignee, status, and priority", () => {
    const task: CalendarTaskEntry = {
      id: "t1",
      kind: "task",
      startDate: "2026-06-01",
      dueDate: "2026-06-03",
      task: {
        id: "t1",
        workspaceId: "ws",
        projectId: "p1",
        projectName: "Alpha",
        projectStatus: "active",
        title: "Ship API",
        description: null,
        status: "in_progress",
        priority: "urgent",
        position: 1000,
        assigneeId: "u1",
        assigneeName: "Alice",
        dueDate: "2026-06-03",
        createdBy: "u1",
        createdAt: "",
        updatedAt: "",
      },
    };
    const ms: CalendarMilestoneEntry = {
      id: "m1",
      kind: "milestone",
      workspaceId: "ws",
      projectId: "p1",
      projectName: "Alpha",
      projectStatus: "active",
      title: "Beta",
      description: null,
      dueDate: "2026-06-10",
      status: "open",
    };

    expect(
      filterCalendarItems([task, ms], {
        kind: "milestone",
        assignee: "all",
        status: "all",
        priority: "all",
      }),
    ).toEqual([ms]);
    expect(
      filterCalendarItems([task, ms], {
        kind: "all",
        assignee: "u1",
        status: "in_progress",
        priority: "urgent",
      }),
    ).toEqual([task]);
    expect(
      filterCalendarItems([task, ms], {
        kind: "all",
        assignee: "unassigned",
        status: "all",
        priority: "all",
      }),
    ).toEqual([]);
  });
});
