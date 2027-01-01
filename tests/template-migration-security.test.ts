import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const readMigration = (name: string) =>
  readFileSync(path.resolve(process.cwd(), "supabase/migrations", name), "utf8");

const stripSqlComments = (sql: string) => sql.replace(/--.*$/gm, "");

describe("Milestone 1 project templates migration static security invariants (not live Postgres RLS)", () => {
  const m9 = stripSqlComments(readMigration("20261231000009_project_templates_ext.sql"));

  it("enables RLS and revokes PUBLIC/anon on task_lists, project_templates, and project_template_runs", () => {
    for (const table of ["task_lists", "project_template_runs"]) {
      expect(m9).toMatch(new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY;`));
      expect(m9).toMatch(
        new RegExp(`REVOKE ALL ON public\\.${table} FROM PUBLIC, anon, authenticated;`),
      );
    }
    expect(m9).toMatch(/REVOKE ALL ON public\.project_templates FROM PUBLIC, anon, authenticated;/);
  });

  it("enforces private template isolation and prevents direct usage_count or source_template_id spoofing", () => {
    expect(m9).toMatch(/CHECK \(visibility IN \('private', 'workspace'\)\)/);
    expect(m9).toMatch(/visibility = 'workspace'\s+OR created_by = auth\.uid\(\)/);
    expect(m9).not.toMatch(/GRANT UPDATE \([^)]*usage_count[^)]*\) ON public\.project_templates/);
    expect(m9).not.toMatch(/GRANT INSERT \([^)]*source_template_id[^)]*\) ON public\.projects/);
    expect(m9).not.toMatch(/GRANT UPDATE \([^)]*source_template_id[^)]*\) ON public\.projects/);
    expect(m9).toMatch(/ON DELETE SET NULL/);
  });

  it("uses advisory locking and unique idempotency keys in atomic create_project_from_template RPC", () => {
    expect(m9).toMatch(/UNIQUE \(workspace_id, created_by, idempotency_key\)/);
    expect(m9).toMatch(/pg_advisory_xact_lock/);
    expect(m9).toMatch(/REVOKE ALL ON FUNCTION public\.create_project_from_template/);
    expect(m9).toMatch(/GRANT EXECUTE ON FUNCTION public\.create_project_from_template/);
  });

  it("sets empty search_path on every SECURITY DEFINER function", () => {
    const blocks = m9.split("SECURITY DEFINER");
    for (let i = 1; i < blocks.length; i += 1) {
      expect((blocks[i] ?? "").slice(0, 120)).toMatch(/SET search_path = ''/);
    }
  });
});
