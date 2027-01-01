import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const readMigration = (name: string) =>
  readFileSync(path.resolve(process.cwd(), "supabase/migrations", name), "utf8");

const stripSqlComments = (sql: string) => sql.replace(/--.*$/gm, "");

describe("Phase 4 projects migration static security invariants (not live Postgres RLS)", () => {
  const m4 = readMigration("20261230000004_projects.sql");
  const m4NoComments = stripSqlComments(m4);

  it("enables RLS, revokes PUBLIC/anon, and uses least-privilege column grants", () => {
    expect(m4NoComments).toMatch(/ALTER TABLE public\.projects ENABLE ROW LEVEL SECURITY;/);
    expect(m4NoComments).toMatch(
      /REVOKE ALL ON public\.projects FROM PUBLIC, anon, authenticated;/,
    );

    const insertGrant = m4NoComments.match(/GRANT INSERT \(([\s\S]*?)\) ON public\.projects/);
    expect(insertGrant).not.toBeNull();
    expect(insertGrant?.[1]).not.toMatch(/\bstatus\b/);
    expect(insertGrant?.[1]).not.toMatch(/\bid\b/);

    const updateGrant = m4NoComments.match(/GRANT UPDATE \(([\s\S]*?)\) ON public\.projects/);
    expect(updateGrant).not.toBeNull();
    expect(updateGrant?.[1]).not.toMatch(/\bworkspace_id\b/);
    expect(updateGrant?.[1]).not.toMatch(/\bcreated_by\b/);
  });

  it("defines UNIQUE (id, workspace_id) and does not create project_members in MVP", () => {
    expect(m4NoComments).toMatch(/UNIQUE \(id, workspace_id\)/);
    expect(m4NoComments).not.toMatch(/CREATE TABLE[\s\S]*?project_members/i);
  });

  it("revokes execute on earlier private trigger helpers and locks immutable project columns", () => {
    expect(m4).toMatch(
      /REVOKE ALL ON FUNCTION private\.set_updated_at\(\) FROM PUBLIC, anon, authenticated;/,
    );
    expect(m4).toMatch(
      /REVOKE ALL ON FUNCTION private\.prevent_profile_immutable_edits\(\) FROM PUBLIC, anon, authenticated;/,
    );
    expect(m4).toMatch(/projects\.workspace_id is immutable/);
    expect(m4).toMatch(/projects\.created_by is immutable/);
  });

  it("scopes select to workspace members, edit to owner/admin or member creator, and delete to owner/admin", () => {
    expect(m4).toMatch(/private\.is_workspace_member\(workspace_id\)/);
    expect(m4).toMatch(/created_by = auth\.uid\(\)/);
    expect(m4).toMatch(/projects_delete_admin_owner[\s\S]*ARRAY\['owner', 'admin'\]/);
  });
});
