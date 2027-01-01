import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const readMigration = (name: string) =>
  readFileSync(path.resolve(process.cwd(), "supabase/migrations", name), "utf8");

const stripSqlComments = (sql: string) => sql.replace(/--.*$/gm, "");

describe("Milestone 3 calendar migration static security invariants (not live Postgres RLS)", () => {
  const m11 = stripSqlComments(readMigration("20261231000011_project_calendar_events.sql"));

  it("enables RLS and revokes PUBLIC/anon on calendar_events and calendar_event_participants", () => {
    for (const table of ["calendar_events", "calendar_event_participants"]) {
      expect(m11).toMatch(new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY;`));
      expect(m11).toMatch(
        new RegExp(`REVOKE ALL ON public\\.${table} FROM PUBLIC, anon, authenticated;`),
      );
    }
  });

  it("enforces date range checks, timed event bounds, and composite same-project foreign keys", () => {
    expect(m11).toMatch(/calendar_events_date_range_check CHECK \(start_date <= end_date\)/);
    expect(m11).toMatch(/calendar_events_timed_bounds_check/);
    expect(m11).toMatch(/REFERENCES public\.projects\(id, workspace_id\)/);
  });

  it("validates participant workspace membership and cleans up removed members", () => {
    expect(m11).toMatch(/validate_calendar_participant_workspace/);
    expect(m11).toMatch(/workspace_members_clear_event_participants/);
  });

  it("sets empty search_path on every SECURITY DEFINER function", () => {
    const blocks = m11.split("SECURITY DEFINER");
    for (let i = 1; i < blocks.length; i += 1) {
      expect((blocks[i] ?? "").slice(0, 120)).toMatch(/SET search_path = ''/);
    }
  });
});
