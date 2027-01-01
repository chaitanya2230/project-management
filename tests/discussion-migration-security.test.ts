import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const readMigration = (name: string) =>
  readFileSync(path.resolve(process.cwd(), "supabase/migrations", name), "utf8");

const stripSqlComments = (sql: string) => sql.replace(/--.*$/gm, "");

describe("Milestone 2 discussions migration static security invariants (not live Postgres RLS)", () => {
  const m10 = stripSqlComments(readMigration("20261231000010_project_discussions.sql"));

  it("enables RLS and revokes PUBLIC/anon on all 5 discussion tables", () => {
    for (const table of [
      "discussion_lists",
      "discussions",
      "discussion_members",
      "discussion_replies",
      "discussion_reads",
    ]) {
      expect(m10).toMatch(new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY;`));
      expect(m10).toMatch(
        new RegExp(`REVOKE ALL ON public\\.${table} FROM PUBLIC, anon, authenticated;`),
      );
    }
  });

  it("enforces private discussion isolation in RLS and keeps reply_count trigger-managed", () => {
    expect(m10).toMatch(/private\.can_view_discussion/);
    expect(m10).toMatch(
      /is_private = false\s+OR author_id = auth\.uid\(\)\s+OR private\.is_discussion_member\(id\)/,
    );
    expect(m10).not.toMatch(/GRANT INSERT \([^)]*reply_count[^)]*\) ON public\.discussions/);
    expect(m10).not.toMatch(/GRANT UPDATE \([^)]*reply_count[^)]*\) ON public\.discussions/);
    expect(m10).not.toMatch(/GRANT UPDATE \([^)]*last_activity_at[^)]*\) ON public\.discussions/);
  });

  it("never leaks private discussions into workspace-wide activity_events", () => {
    expect(m10).toMatch(
      /IF NEW\.is_private = false THEN[\s\S]*INSERT INTO public\.activity_events/,
    );
    expect(m10).toMatch(
      /IF v_disc\.is_private = false THEN[\s\S]*INSERT INTO public\.activity_events/,
    );
  });

  it("clears discussion access on member removal and guards mention notifications", () => {
    expect(m10).toMatch(/workspace_members_clear_discussion_access/);
    expect(m10).toMatch(/REVOKE ALL ON FUNCTION public\.notify_discussion_mentions/);
    expect(m10).toMatch(/GRANT EXECUTE ON FUNCTION public\.notify_discussion_mentions/);
  });

  it("sets empty search_path on every SECURITY DEFINER function", () => {
    const blocks = m10.split("SECURITY DEFINER");
    for (let i = 1; i < blocks.length; i += 1) {
      expect((blocks[i] ?? "").slice(0, 120)).toMatch(/SET search_path = ''/);
    }
  });
});
