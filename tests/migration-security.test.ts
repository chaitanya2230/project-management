import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const readMigration = (name: string) =>
  readFileSync(path.resolve(process.cwd(), "supabase/migrations", name), "utf8");

describe("static SQL migration security invariants (not live Postgres RLS execution)", () => {
  const m1 = readMigration("20261230000001_auth_profiles.sql");
  const m2 = readMigration("20261230000002_workspaces_and_roles.sql");
  const m3 = readMigration("20261230000003_workspace_invites.sql");

  it("keeps profiles free of email column and enforces RLS", () => {
    expect(m1).toMatch(/ALTER TABLE public\.profiles ENABLE ROW LEVEL SECURITY;/);
    expect(m1).toMatch(/REVOKE ALL ON public\.profiles FROM PUBLIC, anon, authenticated;/);
    expect(m1).not.toMatch(/^\s*email\s+text/im);
  });

  it("enables RLS and revokes PUBLIC/anon on workspaces, members, and invites", () => {
    expect(m2).toMatch(/ALTER TABLE public\.workspaces ENABLE ROW LEVEL SECURITY;/);
    expect(m2).toMatch(/REVOKE ALL ON public\.workspaces FROM PUBLIC, anon, authenticated;/);
    expect(m2).toMatch(/ALTER TABLE public\.workspace_members ENABLE ROW LEVEL SECURITY;/);
    expect(m2).toMatch(/REVOKE ALL ON public\.workspace_members FROM PUBLIC, anon, authenticated;/);
    expect(m3).toMatch(/ALTER TABLE public\.workspace_invites ENABLE ROW LEVEL SECURITY;/);
    expect(m3).toMatch(/REVOKE ALL ON public\.workspace_invites FROM PUBLIC, anon, authenticated;/);
  });

  it("sets empty search_path on every SECURITY DEFINER function", () => {
    for (const sql of [m1, m2, m3]) {
      const blocks = sql.split("SECURITY DEFINER");
      for (let i = 1; i < blocks.length; i += 1) {
        const snippet = (blocks[i] ?? "").slice(0, 120);
        expect(snippet).toMatch(/SET search_path = ''/);
      }
    }
  });

  it("enforces FOR UPDATE locking on last-owner check, ownership transfer, and invite accept", () => {
    expect(m2).toMatch(/FROM public\.workspaces w[\s\S]*FOR UPDATE;/);
    expect(m3).toMatch(/FROM public\.workspace_invites wi[\s\S]*FOR UPDATE;/);
  });

  it("enforces single-use, server-generated exact 7-day expiry, non-owner roles, and excludes token_hash from SELECT grant", () => {
    expect(m3).toMatch(/CHECK \(role IN \('admin', 'member', 'viewer'\)\)/);
    expect(m3).toMatch(/CHECK \(max_uses = 1\)/);
    expect(m3).toMatch(/DEFAULT \(now\(\) \+ interval '7 days'\)/);
    expect(m3).toMatch(/CHECK \(\s*expires_at = created_at \+ interval '7 days'\s*\)/);

    const insertGrantMatch = m3.match(/GRANT INSERT \(([\s\S]*?)\) ON public\.workspace_invites/);
    expect(insertGrantMatch).not.toBeNull();
    expect(insertGrantMatch?.[1]).not.toMatch(/expires_at/);
    expect(insertGrantMatch?.[1]).not.toMatch(/use_count/);
    expect(insertGrantMatch?.[1]).not.toMatch(/revoked_at/);

    const selectGrantMatch = m3.match(/GRANT SELECT \(([\s\S]*?)\) ON public\.workspace_invites/);
    expect(selectGrantMatch).not.toBeNull();
    expect(selectGrantMatch?.[1]).not.toMatch(/token_hash/);
  });
});
