import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const readMigration = (name: string) =>
  readFileSync(path.resolve(process.cwd(), "supabase/migrations", name), "utf8");

describe("Phase 8 productivity & reporting migration static security invariants (not live Postgres RLS)", () => {
  const m8 = readMigration("20261230000008_productivity_reporting.sql");

  it("enables RLS and revokes PUBLIC/anon on time_entries, project_templates, and saved_views", () => {
    for (const table of ["time_entries", "project_templates", "saved_views"]) {
      expect(m8).toMatch(new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY;`));
      expect(m8).toMatch(
        new RegExp(`REVOKE ALL ON public\\.${table} FROM PUBLIC, anon, authenticated;`),
      );
    }
  });

  it("bounds time entries and keeps saved_views strictly owner-private", () => {
    expect(m8).toMatch(/CHECK \(duration_minutes BETWEEN 1 AND 1440\)/);
    expect(m8).toMatch(/saved_views_select_own[\s\S]*user_id = auth\.uid\(\)/);
    expect(m8).toMatch(/saved_views_delete_own[\s\S]*user_id = auth\.uid\(\)/);
  });

  it("scopes project_templates to workspace_id to prevent cross-workspace leakage", () => {
    expect(m8).toMatch(
      /project_templates_select_member[\s\S]*private\.is_workspace_member\(workspace_id\)/,
    );
  });
});
