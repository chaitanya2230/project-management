import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BUILT_IN_PROJECT_TEMPLATES } from "@/features/templates/built-in-templates";
import { TEMPLATE_CATEGORIES, templatePayloadSchema } from "@/features/templates/schemas";

const EXPECTED_COUNTS: Record<string, { phases: number; rootTasks: number; milestones: number }> =
  {
    "general-project-management": { phases: 5, rootTasks: 42, milestones: 5 },
    "software-product-development": { phases: 6, rootTasks: 56, milestones: 6 },
    "website-design-and-launch": { phases: 6, rootTasks: 53, milestones: 6 },
    "digital-marketing-campaign": { phases: 6, rootTasks: 48, milestones: 6 },
    "event-planning-and-management": { phases: 6, rootTasks: 52, milestones: 6 },
  };

function hasCycle(edges: Array<{ from: string; to: string }>): boolean {
  const adj = new Map<string, string[]>();
  for (const e of edges) {
    const list = adj.get(e.from) ?? [];
    list.push(e.to);
    adj.set(e.from, list);
  }
  const state = new Map<string, 1 | 2>();
  const dfs = (node: string): boolean => {
    state.set(node, 1);
    for (const next of adj.get(node) ?? []) {
      const s = state.get(next);
      if (s === 1) return true;
      if (!s && dfs(next)) return true;
    }
    state.set(node, 2);
    return false;
  };
  for (const node of adj.keys()) {
    if (!state.get(node) && dfs(node)) return true;
  }
  return false;
}

describe("Built-in system project templates (Milestone 1)", () => {
  it("defines exactly five featured system templates with unique valid slugs and categories", () => {
    expect(BUILT_IN_PROJECT_TEMPLATES).toHaveLength(5);
    const slugs = new Set<string>();
    for (const tpl of BUILT_IN_PROJECT_TEMPLATES) {
      expect(tpl.isSystem).toBe(true);
      expect(tpl.isFeatured).toBe(true);
      expect(tpl.visibility).toBe("workspace");
      expect(tpl.templateVersion).toBe(1);
      expect(tpl.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(slugs.has(tpl.slug)).toBe(false);
      slugs.add(tpl.slug);
      expect(TEMPLATE_CATEGORIES).toContain(tpl.category);
      expect(tpl.tags.length).toBeGreaterThan(0);
      expect(tpl.estimatedDuration.length).toBeGreaterThan(0);
    }
  });

  it.each(BUILT_IN_PROJECT_TEMPLATES)(
    "validates structure, counts, relative dates, hierarchy, and acyclicity for $slug",
    (tpl) => {
      const parsed = templatePayloadSchema.safeParse(tpl.payload);
      expect(parsed.success).toBe(true);

      const expected = EXPECTED_COUNTS[tpl.slug];
      expect(expected).toBeDefined();

      const phases = tpl.payload.phases ?? [];
      expect(phases).toHaveLength(expected!.phases);
      expect(tpl.payload.taskLists).toHaveLength(expected!.phases);
      expect(tpl.payload.milestones).toHaveLength(expected!.milestones);

      const rootTasks = tpl.payload.tasks.filter((t) => t.parentKey === null);
      const subtasks = tpl.payload.tasks.filter((t) => t.parentKey !== null);
      expect(rootTasks).toHaveLength(expected!.rootTasks);
      expect(subtasks.length).toBeGreaterThan(0);

      // Fit comfortably inside create_project_from_template RPC bounds
      expect(tpl.payload.taskLists.length).toBeLessThanOrEqual(100);
      expect(tpl.payload.tasks.length).toBeLessThanOrEqual(500);
      expect(tpl.payload.milestones.length).toBeLessThanOrEqual(200);
      expect(tpl.payload.dependencies.length).toBeLessThanOrEqual(500);

      // Rich overview metadata present
      expect((tpl.payload.objectives ?? []).length).toBeGreaterThanOrEqual(3);
      expect((tpl.payload.recommendedRoles ?? []).length).toBeGreaterThanOrEqual(4);
      expect((tpl.payload.suitableProjectTypes ?? []).length).toBeGreaterThanOrEqual(3);
      expect((tpl.payload.completionCriteria ?? []).length).toBeGreaterThanOrEqual(3);
      expect(tpl.payload.recommendedWorkflow).toBeTruthy();

      const listKeys = new Set(tpl.payload.taskLists.map((l) => l.key));
      const msKeys = new Set(tpl.payload.milestones.map((m) => m.key));
      const taskKeys = new Set(tpl.payload.tasks.map((t) => t.key));

      expect(listKeys.size).toBe(tpl.payload.taskLists.length);
      expect(msKeys.size).toBe(tpl.payload.milestones.length);
      expect(taskKeys.size).toBe(tpl.payload.tasks.length);

      for (const p of phases) {
        expect(listKeys.has(p.taskListKey)).toBe(true);
        if (p.milestoneKey) expect(msKeys.has(p.milestoneKey)).toBe(true);
      }

      for (const m of tpl.payload.milestones) {
        expect(m.dueDate).toBeNull();
        expect(m.dueOffsetDays).toBeGreaterThanOrEqual(0);
      }

      const parentEdges: Array<{ from: string; to: string }> = [];
      for (const t of tpl.payload.tasks) {
        expect(t.assigneeId).toBeNull();
        expect(t.startDate).toBeNull();
        expect(t.dueDate).toBeNull();
        expect(t.description && t.description.length > 10).toBe(true);
        expect(t.startOffsetDays).toBeGreaterThanOrEqual(0);
        expect(t.dueOffsetDays).toBeGreaterThanOrEqual(t.startOffsetDays ?? 0);
        if (t.listKey) expect(listKeys.has(t.listKey)).toBe(true);
        if (t.milestoneKey) expect(msKeys.has(t.milestoneKey)).toBe(true);
        if (t.parentKey) {
          expect(taskKeys.has(t.parentKey)).toBe(true);
          expect(t.parentKey).not.toBe(t.key);
          parentEdges.push({ from: t.parentKey, to: t.key });
        }
      }
      expect(hasCycle(parentEdges)).toBe(false);

      const depEdges: Array<{ from: string; to: string }> = [];
      for (const d of tpl.payload.dependencies) {
        expect(taskKeys.has(d.predecessorKey)).toBe(true);
        expect(taskKeys.has(d.successorKey)).toBe(true);
        expect(d.predecessorKey).not.toBe(d.successorKey);
        depEdges.push({ from: d.predecessorKey, to: d.successorKey });
      }
      expect(depEdges.length).toBeGreaterThan(0);
      expect(hasCycle(depEdges)).toBe(false);
    },
  );
});

describe("20270102000013_system_templates.sql security, idempotency, and payload parity", () => {
  const rawSql = readFileSync(
    path.resolve(process.cwd(), "supabase/migrations/20270102000013_system_templates.sql"),
    "utf8",
  );
  const sql = rawSql.replace(/--.*$/gm, "");

  it("ensures private.try_parse_uuid exists and locks down system templates in RLS", () => {
    expect(sql).toMatch(/CREATE OR REPLACE FUNCTION private\.try_parse_uuid\(value text\)/);
    expect(sql).toMatch(
      /CREATE UNIQUE INDEX IF NOT EXISTS idx_project_templates_system_slug[\s\S]*WHERE is_system = true;/,
    );
    expect(sql).toMatch(/\(is_system = true AND workspace_id IS NULL\)/);
    expect(sql).toMatch(/CREATE POLICY project_templates_insert_member[\s\S]*is_system = false/);
    expect(sql).toMatch(
      /CREATE POLICY project_templates_update_policy[\s\S]*USING \(\s*is_system = false[\s\S]*WITH CHECK \(\s*is_system = false/,
    );
    expect(sql).toMatch(/CREATE POLICY project_templates_delete_policy[\s\S]*is_system = false/);
    expect(sql).not.toMatch(/GRANT (INSERT|UPDATE) \([^)]*is_system[^)]*\) ON public\.project_templates/);
    expect(sql).not.toMatch(/GRANT UPDATE \([^)]*usage_count[^)]*\) ON public\.project_templates/);
  });

  it("keeps create_project_from_template hardened and idempotently seeds all five payloads identically", () => {
    expect(sql).toMatch(/SECURITY DEFINER\s+SET search_path = ''/);
    expect(sql).toMatch(/pg_advisory_xact_lock/);
    expect(sql).toMatch(/\(pt\.is_system = true AND pt\.workspace_id IS NULL\)/);
    expect(sql).toMatch(/ON CONFLICT \(slug\) WHERE is_system = true\s+DO UPDATE SET/);
    expect(sql).not.toMatch(/DO UPDATE SET[\s\S]*usage_count\s*=/);
    // Regression guard for PostgreSQL 42702 (ambiguous project_id OUT variable in UPDATE tasks)
    expect(sql).toMatch(/UPDATE public\.tasks AS t[\s\S]*AND t\.project_id = v_project_id/);
    expect(sql).not.toMatch(/WHERE id = v_succ_id\s+AND project_id = v_project_id/);

    const m14 = readFileSync(
      path.resolve(
        process.cwd(),
        "supabase/migrations/20270102000014_fix_create_project_rpc_ambiguity.sql",
      ),
      "utf8",
    ).replace(/--.*$/gm, "");
    expect(m14).toMatch(/UPDATE public\.tasks AS t[\s\S]*AND t\.project_id = v_project_id/);
    expect(m14).not.toMatch(/WHERE id = v_succ_id\s+AND project_id = v_project_id/);
    expect(m14).toMatch(/SECURITY DEFINER\s+SET search_path = ''/);

    const matches = [...rawSql.matchAll(/\$tpl_payload\$([\s\S]*?)\$tpl_payload\$::jsonb/g)];
    expect(matches).toHaveLength(5);
    matches.forEach((m, idx) => {
      const parsed = JSON.parse(m[1]!);
      expect(parsed).toEqual(BUILT_IN_PROJECT_TEMPLATES[idx]!.payload);
    });
  });
});
