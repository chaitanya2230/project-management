# TeamBoard — Development Status & Repository Audit

> **Audit Date:** 2026-12-30  
> **Working Product Name:** TeamBoard *(original identity — not affiliated with or copied from Freedcamp)*  
> **Source of Truth:** Direct inspection of repository source code, SQL migrations, configs, tests, and local command execution *(cross-referenced with `docs/TEAMBOARD_PROJECT_STATUS.md` and `docs/DEVELOPMENT_ROADMAP.md`)*.  
> **Target Budget:** \$0 initial operating cost (free tiers only; no paid services enabled).

---

## 1. Executive Summary

Based on actual repository evidence, **Phases 1, 2, and 3** are the three development phases implemented in code (following **Phase 0** planning & architecture documentation):

- **Phase 0 (Planning & Architecture):** Completed (documentation complete; `README.md` is stale and still reports Phase 1 as current).
- **Phase 1 (Foundation & Application Shell):** Implemented in code (`src/components/layout/`, design tokens, base shadcn/ui primitives, security headers, Vitest config, placeholder routes).
- **Phase 2 (Authentication & `profiles`):** Implemented locally (`src/features/auth/`, `src/lib/supabase/`, `src/middleware.ts`, Migration 1). **Not yet applied or verified against hosted Supabase.**
- **Phase 3 (Workspaces, 4 Roles & Single-Use 7-Day Copyable Invites):** Implemented locally (`src/features/workspaces/`, `src/features/invites/`, workspace routes, Migrations 2 & 3). **Not yet applied or verified against hosted Supabase.**
- **Phases 4 (Projects Module):** **Implemented locally** (`supabase/migrations/20261230000004_projects.sql`, `src/features/projects/`, `/workspaces/[workspaceId]/projects` and `/[projectId]`, RBAC helpers, and 4 new test files). **Not yet applied to hosted Supabase or executed locally** because `npm install` stalled in the `OneDrive` workspace.
- **Phase 5 (Tasks, List View, Basic Filters, Kanban Board & Live Overview):** **Implemented locally** (`supabase/migrations/20261230000005_tasks.sql`, `src/features/tasks/`, live `/workspaces/[workspaceId]/tasks`, live task counts & board on Project Overview and Dashboard, plus 5 new test files). **MVP code is complete locally; checks & hosted DB verification are pending.**
- **Phase 6 (Collaboration — comments, activity, notifications, private attachments):** **Implemented locally** (`supabase/migrations/20261230000006_collaboration.sql`, `src/features/collaboration/`, `/activity` & `/notifications` routes, 2 test files). **Checks & hosted DB apply pending.**
- **Phase 7 (Calendar, Milestones, Subtasks & Finish-to-Start Dependencies):** **Implemented locally** (`supabase/migrations/20261230000007_planning.sql`, `src/features/planning/`, `/calendar` route, cycle-prevention triggers, 2 test files). **Checks & hosted DB apply pending.**
- **Phase 8 (Time Tracking, Reports, Safe CSV Export, Templates & Saved Views):** **Implemented locally** (`supabase/migrations/20261230000008_productivity_reporting.sql`, `src/features/reporting/`, `/reports` route, formula-injection-safe CSV export, 2 test files). **Checks & hosted DB apply pending.**
- **Phases 9–10 (Optional AI Adapter, CI Workflow, QA & Release Runbook):** **Implemented locally** (`src/features/ai/provider.ts` disabled by default, `.github/workflows/ci.yml`, `docs/QA_AND_RELEASE_RUNBOOK.md`, `tests/ai-guardrails.test.ts`). **Ready for your final local verification & hosted Supabase migration pass.**

### Immediate Environment Findings (Verified This Session)
- `git status`: clean working tree on `main`, single commit `0a3c186 Initial TeamBoard project setup`.
- `node_modules` is **not installed** in this workspace (`Test-Path node_modules` = `False`).
- `.env.local` is **not present** in this workspace (`Test-Path .env.local` = `False`).
- Static source scan of `src/`: `0` matches for `SERVICE_ROLE`, `dangerouslySetInnerHTML`, or `console.log(`.

> **Important:** Do **not** jump to Phase 6. The next incomplete milestones are:
> 1. **Environment & Hosted DB Verification:** Restore `node_modules` / `.env.local`, verify existing checks pass, resolve the Supabase MCP org mismatch documented in `docs/TEAMBOARD_PROJECT_STATUS.md`, apply Migrations `000001`–`000003` (with explicit approval), and run live Auth + PostgreSQL RLS + concurrent invite verification.
> 2. **Phase 4 — Projects Module** (workspace-wide visibility, no `project_members` table).
> 3. **Phase 5 — Tasks, List View (Basic Filters), 3-Column Kanban & Live Overview** (completes MVP).

---

## 2. Technology Stack (Verified from `package.json`)

| Layer | Technology | Declared Version (`package.json`) |
| --- | --- | --- |
| Framework | Next.js (App Router) | `^15.5.31` |
| UI Runtime | React / React DOM | `^19.3.1` / `^19.3.1` |
| Language | TypeScript (strict) | `^6.0.3` |
| Styling | Tailwind CSS / `@tailwindcss/postcss` | `^4.3.5` / `^4.3.5` |
| UI Primitives | Radix Dialog, Radix Slot, CVA, `clsx`, `tailwind-merge`, `lucide-react` | `^1.3.8` / `^1.5.6` / `^0.7.1` / `^2.1.1` / `^3.7.3` / `^1.97.0` |
| Backend & Auth | `@supabase/supabase-js` / `@supabase/ssr` | `^2.121.0` / `^0.12.7` |
| Validation | Zod | `^4.6.7` |
| Testing | Vitest / React Testing Library / `jest-dom` / `user-event` / `jsdom` | `^5.1.2` / `^16.3.3` / `^8.0.0` / `^14.6.15` / `^29.1.1` |
| Linting / Format | ESLint / `eslint-config-next` / Prettier | `^9.39.5` / `^15.5.31` / `^3.10.3` |

No second backend, ORM, paid API, or runtime service-role client is present.

---

## 3. Phase-Wise Progress Tracker

| Phase | Roadmap Name (`DEVELOPMENT_ROADMAP.md`) | Master Prompt Mapping | Status | Notes |
| --- | --- | --- | --- | --- |
| **Phase 0** | Discovery, Requirements & Architecture | Pre-dev planning | **COMPLETED** | 12 docs in `docs/`, `.agent/rules/`, `.agent/workflows/`, `.github/pull_request_template.md`. `README.md` is stale (still says Phase 1). |
| **Phase 1** | Repository Foundation & App Shell | Foundation | **COMPLETED** *(unverified locally without `node_modules`)* | Next.js App Router, Tailwind v4, shadcn/ui primitives, AppShell/Sidebar/Topbar, theme toggle, security headers, Vitest config & 14 test files on disk. |
| **Phase 2** | Authentication & `profiles` | Auth | **PARTIALLY COMPLETED** *(code complete; hosted DB unverified)* | Auth forms/actions/routes, `safeRedirectPath`, fail-closed `src/middleware.ts`, `20261230000001_auth_profiles.sql` (no `email` column). Migration not applied; live Auth/RLS not tested. |
| **Phase 3** | Workspaces, 4 Roles & Single-Use 7-Day Invites | Multi-tenancy + Invites (MVP override) | **PARTIALLY COMPLETED** *(code complete; hosted DB unverified)* | `create_workspace` / `transfer_workspace_ownership` RPCs, 4-role RBAC, last-owner trigger, hashed single-use 7-day invites, `preview`/`accept` `FOR UPDATE` RPCs, `/invite/[token]` (`no-referrer`, `no-store`). Migrations 2 & 3 not applied; live RLS/concurrency not tested. |
| **Phase 4** | Projects Module & Overview Shell | MVP Core | **PARTIALLY COMPLETED** *(implemented locally; checks & hosted DB pending)* | Migration 4 (`20261230000004_projects.sql`), `src/features/projects/`, routes `/workspaces/[workspaceId]/projects` & `/[projectId]`, RBAC helpers, 4 test files. Not yet applied to hosted DB or run via Vitest/`tsc` due to `npm install` stall. |
| **Phase 5** | Tasks, List View, Basic Filters, Kanban & Live Overview | MVP Core | **PARTIALLY COMPLETED** *(implemented locally; checks & hosted DB pending)* | Migration 5 (`20261230000005_tasks.sql`), `src/features/tasks/`, live `/tasks`, live Project Overview & Dashboard counts, 5 test files. Not yet applied to hosted DB or run via Vitest/`tsc`. |
| **Phase 6** | Collaboration (Comments, Activity, Notifications, Attachments) | Master Prompt Phase 6 | **PARTIALLY COMPLETED** *(implemented locally; checks & hosted DB pending)* | Migration 6 (`20261230000006_collaboration.sql`), `src/features/collaboration/`, `/activity` & `/notifications`, private `task-attachments` bucket (5 MB, MIME allow-list, 60s signed URLs), 2 test files. |
| **Phase 7** | Calendar, Milestones, Subtasks, Dependencies | Master Prompt Phase 7 | **PARTIALLY COMPLETED** *(implemented locally; checks & hosted DB pending)* | Migration 7 (`20261230000007_planning.sql`), `src/features/planning/`, `/calendar`, recursive CTE cycle-prevention triggers for subtasks & finish-to-start dependencies, 2 test files. |
| **Phase 8** | Time Tracking, Reports, CSV Export, Templates, Saved Views | Master Prompt Phase 8 | **PARTIALLY COMPLETED** *(implemented locally; checks & hosted DB pending)* | Migration 8 (`20261230000008_productivity_reporting.sql`), `src/features/reporting/`, `/reports`, formula-injection-safe `csv.ts`, 2 test files. |
| **Phase 9** | Testing, Security Hardening & Free-Tier Deployment | Master Prompt Phase 10 | **PARTIALLY COMPLETED** *(CI & runbook ready; checks & live audit pending)* | `.github/workflows/ci.yml` + `docs/QA_AND_RELEASE_RUNBOOK.md` (multi-account matrix, backup/restore, rollback, free-tier terms check). |
| **Phase 10** | Optional AI Capabilities | Master Prompt Phase 9 | **PARTIALLY COMPLETED** *(disabled-by-default adapter)* | `src/features/ai/provider.ts` (disabled unless server flag + key set; zero automatic writes; zero paid APIs wired) + `tests/ai-guardrails.test.ts`. |

---

## 4. Feature-Level Audit Classification

### Auth & Profile (`src/features/auth/`, `src/lib/supabase/`)
| Feature | Status | Evidence / Notes |
| --- | --- | --- |
| Supabase SSR clients (`client`, `server`, `middleware`, `env`) | **COMPLETED** | Present in `src/lib/supabase/`; fail-closed when env vars are missing. |
| Sign up, Sign in, Sign out, Forgot/Reset Password, `/auth/callback` | **PARTIALLY COMPLETED** | Routes & actions exist under `src/app/(auth)/` and `src/app/auth/callback/route.ts`. Needs live hosted Supabase verification. |
| Safe redirect validation (`safeRedirectPath`) | **COMPLETED** | `src/lib/auth/safe-redirect.ts` + `tests/safe-redirect.test.ts`. |
| `public.profiles` table & RLS (no `email` column) | **PARTIALLY COMPLETED** | `supabase/migrations/20261230000001_auth_profiles.sql` exists locally. Not applied to hosted DB; needs `REVOKE EXECUTE` tightening on two trigger helper functions in a future forward migration. |
| Profile edit on `/settings` | **PARTIALLY COMPLETED** | `profile-form.tsx` exists. Requires live DB to verify end-to-end. |

### Workspaces, Roles & Invitations (`src/features/workspaces/`, `src/features/invites/`)
| Feature | Status | Evidence / Notes |
| --- | --- | --- |
| Create workspace (`create_workspace` RPC) | **PARTIALLY COMPLETED** | Atomic RPC in Migration 2 + `create-workspace-form.tsx`. Not applied/tested live. |
| Workspace switcher & hint cookie | **COMPLETED** | `workspace-switcher.tsx`, `cookies.ts` (re-verified server-side). |
| Update / Delete workspace (owner-only delete) | **PARTIALLY COMPLETED** | `workspace-settings-forms.tsx` + RLS policies in Migration 2. Not applied/tested live. |
| Member directory (no emails) & 4-role RBAC | **PARTIALLY COMPLETED** | `src/lib/auth/permissions.ts`, `member-management.tsx`, Migration 2. Not applied/tested live. |
| Last-owner protection & ownership transfer | **PARTIALLY COMPLETED** | `FOR UPDATE` trigger + `transfer_workspace_ownership` RPC in Migration 2. Concurrency not tested live. |
| Single-use 7-day copyable invites (hashed tokens) | **PARTIALLY COMPLETED** | `tokens.ts`, `actions.ts`, `invite-manager.tsx`, `accept-invite-card.tsx`, Migration 3 (`expires_at` server-generated via `DEFAULT (now() + interval '7 days')`, exact `CHECK`, `token_hash` excluded from `SELECT` grant, `FOR UPDATE` lock in `accept_workspace_invite`). Not applied/tested live. |
| `/invite/[token]` headers | **COMPLETED** | `next.config.ts` sets `Referrer-Policy: no-referrer` and `Cache-Control: no-store, max-age=0`. |
| Invite rejection action | **NOT STARTED** | Deferred / optional for Phase 6 Collaboration. |

### MVP Core Modules (Missing)
| Feature | Status | Evidence |
| --- | --- | --- |
| Projects CRUD, archive/restore, overview | **NOT STARTED** | Placeholder page only (`src/app/workspaces/[workspaceId]/projects/page.tsx`). |
| Tasks CRUD, assignee, status (`todo`/`in_progress`/`done`), priority | **NOT STARTED** | Placeholder page only (`src/app/workspaces/[workspaceId]/tasks/page.tsx`). |
| Task list with URL-synced basic filters & pagination | **NOT STARTED** | Not started. |
| 3-column Kanban board + accessible move controls | **NOT STARTED** | Not started. |
| Live Dashboard progress metrics | **NOT STARTED** | Dashboard displays explicit note that metrics connect in Phases 4 & 5 (no fake stats). |

### Post-MVP Modules
| Feature | Status |
| --- | --- |
| Task comments, activity feed, in-app notifications, private attachments | **NOT STARTED** |
| Calendar (month/week/list), milestones, subtasks, dependencies, Gantt/timeline | **NOT STARTED** |
| Time tracking, reports, CSV export, templates, custom statuses, global search, saved views | **NOT STARTED** |
| Optional AI assistant (disabled by default) | **NOT STARTED** |

---

## 5. Database Tables & Migrations

| Order | File | Tables / Key Objects | Hosted DB Status |
| --- | --- | --- | --- |
| 1 | `supabase/migrations/20261230000001_auth_profiles.sql` | `private` schema, `public.profiles` (no `email`), `on_auth_user_created` trigger, RLS | **Not applied** |
| 2 | `supabase/migrations/20261230000002_workspaces_and_roles.sql` | `public.workspaces`, `public.workspace_members`, 4 `private` anti-recursion helpers, last-owner trigger, `create_workspace` & `transfer_workspace_ownership` RPCs, extended `profiles` SELECT RLS | **Not applied** |
| 3 | `supabase/migrations/20261230000003_workspace_invites.sql` | `public.workspace_invites` (`token_hash` excluded from SELECT grant, server-computed 7-day `expires_at`, `max_uses = 1`), `preview_workspace_invite` & `accept_workspace_invite` RPCs | **Not applied** |
| 4 | `supabase/migrations/20261230000004_projects.sql` | `public.projects` (`UNIQUE (id, workspace_id)`, workspace-wide visibility, no `project_members`, immutable trigger, RLS), plus forward `REVOKE ALL` on `private.set_updated_at()` and `private.prevent_profile_immutable_edits()` | **Not applied** |
| 5 | `supabase/migrations/20261230000005_tasks.sql` | `public.tasks` (composite FK `(project_id, workspace_id)`, `todo`/`in_progress`/`done`, priority, position, assignee-membership trigger, removed-member cleanup trigger, RLS) | **Not applied** |
| 6 | `supabase/migrations/20261230000006_collaboration.sql` | `public.task_comments`, append-only `public.activity_events`, recipient-only `public.notifications`, `public.task_attachments` + private `task-attachments` Storage bucket (5 MB, MIME allow-list) + trusted triggers | **Not applied** |
| 7 | `supabase/migrations/20261230000007_planning.sql` | `public.milestones`, subtask/milestone linkage on `public.tasks`, `public.task_dependencies` (finish-to-start, same-project FKs, recursive CTE cycle triggers) | **Not applied** |
| 8 | `supabase/migrations/20261230000008_productivity_reporting.sql` | `public.time_entries`, workspace-scoped `public.project_templates`, owner-private `public.saved_views` | **Not applied** |
| — | `supabase/seed.sql` | Safe comment-only placeholder | N/A |

No migrations exist yet for Phase 9+ tables.

---

## 6. Checks Executed During This Audit

| Check | Command | Exit Code | Actual Result |
| --- | --- | --- | --- |
| Git status & history | `git status; git log -n 20 --oneline` | `0` | Clean working tree on `main` (`0a3c186 Initial TeamBoard project setup`) |
| TypeScript | `npm run typecheck` | `1` | **FAILED (env):** `'tsc' is not recognized` (`node_modules` missing) |
| ESLint | `npm run lint` | `1` | **FAILED (env):** `'eslint' is not recognized` (`node_modules` missing) |
| Tests (Vitest) | `npm run test` | `1` | **FAILED (env):** `'vitest' is not recognized` (`node_modules` missing) |
| Production build | `npm run build` | — | **NOT RUN** (`node_modules` and `.env.local` missing) |
| Source security scan | PowerShell `Select-String` on `src/` | `0` | `0` matches for `SERVICE_ROLE`, `dangerouslySetInnerHTML`, `console.log(` |
| Live PostgreSQL RLS | — | — | **NOT RUN** (no live DB connection in this session) |

*14 test files exist on disk under `tests/` (`app-shell`, `auth-actions`, `auth-errors`, `auth-forms`, `auth-schemas`, `constants`, `invite-actions`, `invite-tokens`, `middleware`, `migration-security`, `permissions`, `safe-redirect`, `setup`, `workspace-actions`, `workspace-ui` — 15 files including `setup.ts`).*

---

## 7. Security & Architecture Observations

1. **Solid baseline already present:**
   - RLS enabled on all 3 tables with least-privilege column grants.
   - Zero `email` column in `public.profiles`; teammate emails never exposed.
   - Anti-recursion `private` `SECURITY DEFINER` helpers read `auth.uid()` directly with `SET search_path = ''`.
   - Single-use 7-day invite tokens hashed with SHA-256; `token_hash` excluded from `SELECT` grant; server-generated `expires_at`; `FOR UPDATE` locking on acceptance.
   - `Referrer-Policy: no-referrer` and `Cache-Control: no-store` on `/invite/:path*`.
   - Zero `SERVICE_ROLE` / `dangerouslySetInnerHTML` / `console.log(` in `src/`.
2. **Items flagged for follow-up (`NEEDS SECURITY REVIEW`):**
   - Live PostgreSQL RLS & multi-account tenant-isolation tests have **not** been executed yet.
   - Migration 1 helper functions (`private.set_updated_at()`, `private.prevent_profile_immutable_edits()`) lack explicit `REVOKE EXECUTE ... FROM PUBLIC, anon, authenticated` (low risk due to schema isolation; tighten in a forward migration — never edit an already-applied migration).
   - No `Content-Security-Policy` header in `next.config.ts` yet (add during security hardening / pre-release).
   - `docs/TEAMBOARD_PROJECT_STATUS.md` flags an unresolved Supabase MCP org mismatch (`getintern` vs `SmartDoc` / `xrjagmmyijaoywtbwqxe`) and notes a previously pasted secret key that must be rotated by the user.
   - `docs/TEAMBOARD_PROJECT_STATUS.md` also notes transitive `postcss` advisories under `next@15.5.31` (deferred — requires explicit approval before any major upgrade).
3. **Minor documentation drift:**
   - `README.md` still reports Phase 1 as current / Phase 2 as next.
   - `src/features/invites/actions.ts`: `InviteFormState.expiresAt` is declared but not populated on creation (server computes `expires_at` authoritatively in PostgreSQL).

---

## 8. Recommended Next Milestones (In Order)

1. **Milestone A — Environment & Live Foundation Verification (Blocker Removal):**
   - Install dependencies (`npm install`), restore `.env.local` (publishable key only), run `typecheck`, `lint`, `test`, and `build`.
   - Confirm Supabase connection to the intended project (`SmartDoc` / `xrjagmmyijaoywtbwqxe`), apply Migrations `000001`–`000003` with explicit approval, and run live Auth + RLS + 4-role + last-owner + concurrent invite acceptance tests.
2. **Milestone B — Phase 4: Projects Module:**
   - Forward migration `20261230000004_projects.sql` (`projects` table with `UNIQUE (id, workspace_id)` and RLS — workspace-wide visibility, no `project_members` table).
   - Projects CRUD, archive/restore, active/archived filter, overview shell, Server Actions, Zod schemas, and unit + RLS tests.
3. **Milestone C — Phase 5: Tasks, List View (Basic Filters) & 3-Column Kanban (Completes MVP):**
   - Forward migration `20261230000005_tasks.sql` (`tasks` table with composite FK to `projects`, assignee-membership trigger, `todo`/`in_progress`/`done`, priority, position, due_date, RLS).
   - Task CRUD + detail drawer, live project overview & dashboard counts, URL-synced basic filters + pagination, 3-column Kanban board with accessible move controls.
4. **Milestone D — Post-MVP Phases (6 → 7 → 8 → Optional AI → Hardening & Release):**
   - Proceed one approved milestone at a time per `docs/DEVELOPMENT_ROADMAP.md` and `AGENTS.md`.
