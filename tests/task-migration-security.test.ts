import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const readMigration = (name: string) =>
  readFileSync(path.resolve(process.cwd(), "supabase/migrations", name), "utf8");

describe("Phase 5 tasks migration static security invariants (not live Postgres RLS)", () => {
  const m5 = readMigration("20261230000005_tasks.sql");

  it("enables RLS, revokes PUBLIC/anon, and uses least-privilege column grants", () => {
    expect(m5).toMatch(/ALTER TABLE public\.tasks ENABLE ROW LEVEL SECURITY;/);
    expect(m5).toMatch(/REVOKE ALL ON public\.tasks FROM PUBLIC, anon, authenticated;/);

    const updateGrant = m5.match(/GRANT UPDATE \(([\s\S]*?)\) ON public\.tasks/);
    expect(updateGrant).not.toBeNull();
    expect(updateGrant?.[1]).not.toMatch(/workspace_id/);
    expect(updateGrant?.[1]).not.toMatch(/project_id/);
    expect(updateGrant?.[1]).not.toMatch(/created_by/);
  });

  it("enforces composite FK (project_id, workspace_id) and assignee workspace membership trigger", () => {
    expect(m5).toMatch(
      /FOREIGN KEY \(project_id, workspace_id\)\s*REFERENCES public\.projects\(id, workspace_id\)/,
    );
    expect(m5).toMatch(/validate_task_assignee_membership/);
    expect(m5).toMatch(/clear_removed_member_assignments/);
  });

  it("sets empty search_path on every SECURITY DEFINER function and revokes execute", () => {
    const blocks = m5.split("SECURITY DEFINER");
    for (let i = 1; i < blocks.length; i += 1) {
      expect((blocks[i] ?? "").slice(0, 120)).toMatch(/SET search_path = ''/);
    }
    expect(m5).toMatch(
      /REVOKE ALL ON FUNCTION private\.validate_task_assignee_membership\(\) FROM PUBLIC, anon, authenticated;/,
    );
    expect(m5).toMatch(
      /REVOKE ALL ON FUNCTION private\.clear_removed_member_assignments\(\) FROM PUBLIC, anon, authenticated;/,
    );
  });

  it("scopes select to members, write to owner/admin/member, and delete to owner/admin or creator member", () => {
    expect(m5).toMatch(/tasks_select_member[\s\S]*private\.is_workspace_member\(workspace_id\)/);
    expect(m5).toMatch(
      /tasks_insert_member[\s\S]*created_by = auth\.uid\(\)[\s\S]*ARRAY\['owner', 'admin', 'member'\]/,
    );
    expect(m5).toMatch(/tasks_delete_policy[\s\S]*created_by = auth\.uid\(\)/);
  });
});
