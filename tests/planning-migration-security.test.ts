import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const readMigration = (name: string) =>
  readFileSync(path.resolve(process.cwd(), "supabase/migrations", name), "utf8");

describe("Phase 7 planning migration static security invariants (not live Postgres RLS)", () => {
  const m7 = readMigration("20261230000007_planning.sql");

  it("enables RLS on milestones and task_dependencies and revokes PUBLIC/anon", () => {
    for (const table of ["milestones", "task_dependencies"]) {
      expect(m7).toMatch(new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY;`));
      expect(m7).toMatch(
        new RegExp(`REVOKE ALL ON public\\.${table} FROM PUBLIC, anon, authenticated;`),
      );
    }
  });

  it("enforces same-project constraints, no self-dependencies, and finish_to_start only", () => {
    expect(m7).toMatch(/tasks_no_self_parent/);
    expect(m7).toMatch(/task_dependencies_no_self/);
    expect(m7).toMatch(/dependency_type = 'finish_to_start'/);
    expect(m7).toMatch(/REFERENCES public\.tasks\(id, project_id, workspace_id\)/);
  });

  it("prevents subtask and dependency cycles using recursive CTE triggers with empty search_path", () => {
    expect(m7).toMatch(/prevent_task_parent_cycle/);
    expect(m7).toMatch(/prevent_task_dependency_cycle/);
    const blocks = m7.split("SECURITY DEFINER");
    for (let i = 1; i < blocks.length; i += 1) {
      expect((blocks[i] ?? "").slice(0, 120)).toMatch(/SET search_path = ''/);
    }
  });
});
