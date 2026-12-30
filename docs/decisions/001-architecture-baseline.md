# ADR-001: Architecture Baseline & Conflict Resolution

> **Date:** 2026-12-30  
> **Status:** Proposed — Pending User Approval at Phase 0 Exit Gate  
> **Deciders:** Project Owner (User), Developer A (Platform Owner)

---

## Context

We are building **TeamBoard** (temporary working name), an original multi-tenant project and team management web application targeting a **$0 free-tier initial budget**. During Phase 0 inspection we reviewed:
1. User overriding decisions (Turn 1) and answers 1–7 (Turn 2).
2. `antigravity_harness_files.zip` (10 starter files).
3. `project_management_platform_complete_plan_with_harness.docx` (8-page plan).
4. The detailed Phase 0 specification prompt (Turn 3).

Several conflicts existed between those documents. Per explicit user direction, **the user's explicit overriding decisions take priority**.

---

## Decisions

1. **Application Stack:** Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui, Supabase (Auth + PostgreSQL, `@supabase/supabase-js`, `@supabase/ssr`), `npm`, Git + GitHub. No second backend, no Prisma, no unnecessary dependencies.
2. **Product Name & Originality:** Temporary name **TeamBoard**. Original visual palette (Cool Slate + Deep Slate Teal), original copy, zero Freedcamp branding/assets/code.
3. **Database & Free-Tier Strategy:** One free hosted Supabase development project for now. Migrations and safe comment-only `seed.sql` stay in `supabase/` so local Docker fallback remains possible later. Never run destructive DB resets on the shared dev project.
4. **Authentication & `profiles`:** Create `public.profiles` (`id`, `display_name`, `avatar_url`, timestamps — **no `email`**) and its RLS rules in Phase 2 (Authentication). Always verify server auth via `supabase.auth.getUser()`.
5. **Tenancy & Roles:** 4 roles (`owner`, `admin`, `member`, `viewer`) stored in `workspace_members` (single source of truth for ownership). All RLS helpers live in non-exposed `private` schema with `SECURITY DEFINER`, `STABLE`, `SET search_path = ''` to prevent recursion.
6. **Copyable Invite Links (MVP):** Single-use (`max_uses = 1`), 7-day expiry, SHA-256 `token_hash` stored only, roles restricted to `admin`/`member`/`viewer` (never `owner`), built in Phase 3 right after workspaces and before projects/tasks.
7. **Project Visibility (MVP):** All workspace members can see all workspace projects. **No `project_members` table in MVP** (deferred design documented for Phase 6+ optional use).
8. **Task Model (MVP):** 3 statuses (`todo`, `in_progress`, `done`), 4 priorities (`low`, `medium`, `high`, `urgent`), `workspace_id` + composite FK `(project_id, workspace_id) → projects(id, workspace_id)`, trigger-validated `assignee_id` in same workspace, fractional `position` for Kanban ordering.
9. **Member Permission Defaults:** `member` edits/archives projects they created, edits any workspace task, and deletes tasks they created. `viewer` is strictly read-only everywhere.
10. **Privacy:** Teammate emails stay private (not stored in `profiles`, never returned in member lists).
11. **Phased Roadmap:** Uses the 11-phase roadmap (Phases 0–10), placing copyable invites inside Phase 3 and keeping Phase 9 available as an optional MVP deployment pass right after Phase 5.

---

## Conflict Resolution Log

| Conflict | Source A (Older / Template Docs) | Source B (User Overriding Decisions) | Resolution in This Baseline |
| --- | --- | --- | --- |
| **Invites timing** | Harness `PROJECT_BRIEF.md`, guide Phase 2, and Turn 3 Phase 0 prompt list invites as *Post-MVP / Future*. | Build invites right after workspaces, before projects & tasks (single-use, 7-day copyable link). | **In MVP (Phase 3, before Phase 4 Projects).** Flagged for confirmation at exit gate. |
| **`project_members` table** | Harness docs, guide Section 7, and Turn 3 prompt include `project_members` as starting entity. | All workspace members see all projects. No `project_members` table yet. | **Deferred to Phase 6+ optional.** Full future schema + FK relationship documented in `DATABASE_DESIGN.md`. |
| **`viewer` role** | Harness `PROJECT_BRIEF.md` lists only `owner`/`admin`/`member`. | 4 roles: `owner`, `admin`, `member`, `viewer`. | **All 4 roles included everywhere.** |
| **Calendar in primary nav** | `.agent/rules/01-product-and-scope.md` and Turn 3 prompt list `Calendar` in nav. | Calendar comes after MVP. | **Deferred to Phase 7.** Nav slot reserved in `UI_GUIDELINES.md` without shipping a dead link in MVP. |
| **Basic list filters** | Guide Phase 3 & Turn 3 prompt put "Search and saved views" in Future. | List view with basic filters is in MVP. | **Basic filters in MVP (Phase 5);** global search & saved views stay post-MVP (Phase 8). |
| **Activity feed (`activity_events`)** | Harness `PROJECT_BRIEF.md` & `01-product-and-scope.md` list "basic activity" in MVP (conflicts with guide Phase 2 & Turn 3 prompt). | Not in MVP list. | **Post-MVP (Phase 6).** |
| **Schema naming** | Guide uses `workspaces.owner_id`, `tasks` without `workspace_id`, project `start_date`/`due_date`. | Explicit tenant boundary + minimal MVP schema. | Keep `display_name` (matches guide), track ownership solely in `workspace_members`, include `workspace_id` on `tasks` for strict RLS & composite FK, defer project dates. |
| **Local DB vs hosted DB** | `04-free-tier-and-deployment.md` asks for local DB/seed path. | One free hosted Supabase dev project for now. | Use single hosted dev project now; keep migrations & safe `seed.sql` placeholder ready for later local Docker fallback. |
| **Phase numbering** | Earlier draft used Phases 0–7. | Turn 3 prompt defines Phases 0–10. | Adopted **Phases 0–10** with invites inside Phase 3 and optional MVP deploy pass in Phase 9 after Phase 5. |

---

## Consequences

- **Positive:** Strong tenant isolation from line 1, clear MVP scope with zero dead links, $0 budget maintained, and clean upgrade path for post-MVP collaboration features.
- **Trade-offs:** Sharing one hosted dev DB requires strict single-author migration locks and careful test-row cleanup (no `db reset`). Copyable links rely on manual sharing until an approved free/paid email option is needed.
- **Next step:** After explicit user approval of Phase 0, Phase 1 extracts and updates the harness pack (`AGENTS.md`, `.agent/`, `README.md`, `.env.example`) to match this baseline and scaffolds the Next.js app.
