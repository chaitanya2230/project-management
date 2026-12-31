import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const readMigration = (name: string) =>
  readFileSync(path.resolve(process.cwd(), "supabase/migrations", name), "utf8");

const stripSqlComments = (sql: string) => sql.replace(/--.*$/gm, "");

describe("Phase 6 collaboration migration static security invariants (not live Postgres RLS)", () => {
  const m6 = readMigration("20261230000006_collaboration.sql");
  const m6NoComments = stripSqlComments(m6);

  it("enables RLS on all collaboration tables and revokes PUBLIC/anon", () => {
    for (const table of ["task_comments", "activity_events", "notifications", "task_attachments"]) {
      expect(m6NoComments).toMatch(
        new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY;`),
      );
      expect(m6NoComments).toMatch(
        new RegExp(`REVOKE ALL ON public\\.${table} FROM PUBLIC, anon, authenticated;`),
      );
    }
  });

  it("keeps activity_events append-only and notifications recipient-only", () => {
    expect(m6NoComments).not.toMatch(/GRANT INSERT[^;]*ON public\.activity_events;/);
    expect(m6NoComments).not.toMatch(/GRANT UPDATE[^;]*ON public\.activity_events;/);
    expect(m6NoComments).not.toMatch(/GRANT DELETE[^;]*ON public\.activity_events;/);
    expect(m6NoComments).toMatch(/notifications_select_own[\s\S]*?user_id = auth\.uid\(\)/);
    expect(m6NoComments).toMatch(
      /GRANT UPDATE \(read_at\) ON public\.notifications TO authenticated;/,
    );
  });

  it("creates task-attachments bucket as private with 5 MB limit and safe UUID-parsed storage RLS", () => {
    expect(m6NoComments).toMatch(/'task-attachments',\s*false,\s*5242880/);
    expect(m6NoComments).toMatch(/private\.try_parse_uuid/);
    expect(m6NoComments).toMatch(/storage_task_attachments_select/);
    expect(m6NoComments).toMatch(/private\.is_workspace_member/);
  });

  it("sets empty search_path on every SECURITY DEFINER function", () => {
    const blocks = m6NoComments.split("SECURITY DEFINER");
    for (let i = 1; i < blocks.length; i += 1) {
      expect((blocks[i] ?? "").slice(0, 120)).toMatch(/SET search_path = ''/);
    }
  });
});
