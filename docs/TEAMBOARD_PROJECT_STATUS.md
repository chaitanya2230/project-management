# TeamBoard — Project Status & Engineering Handoff

> **Snapshot Date:** 2026-12-30  
> **Working Product Name:** TeamBoard *(temporary; original identity — not affiliated with or copied from Freedcamp)*  
> **Current Stage:** Phases 0–3 implemented and validated locally; **hosted Supabase migration apply & live PostgreSQL RLS verification are pending** due to a Supabase MCP account/organization mismatch. **Phase 4 has NOT started.**  
> **Target Budget:** $0 initial operating budget (free tiers only).

---

## 1. Project Overview

- **Project name:** TeamBoard (temporary working name).
- **Purpose:** An original, responsive, multi-user project and team management web application inspired by common project-management workflows.
- **Problem it solves:** Gives small teams one structured, private workspace to organize projects, track tasks, manage membership roles, and collaborate securely without committing to paid software upfront.
- **Target users:** Small software, product, operations, and student/hobby teams needing isolated workspaces with clear role-based access (`owner`, `admin`, `member`, `viewer`).
- **Planned MVP features:** Authentication with password recovery and private-email profiles, multi-tenant workspaces with 4 roles, single-use 7-day copyable invite links, workspace-wide projects (no `project_members` table in MVP), tasks with assignee/status (`todo`, `in_progress`, `done`)/priority/due date, task list with URL-synced basic filters, 3-column Kanban board, and project overview with live progress counts.
- **Architecture:** Single Next.js App Router web application backed solely by Supabase (Auth + PostgreSQL + `@supabase/ssr`). Authorization is enforced twice — server-side (`getUser()` + centralized RBAC helpers) and in PostgreSQL Row Level Security (RLS) + triggers.
- **Current stage:** Foundation (Phase 1), Authentication & `profiles` (Phase 2), and Workspaces/Roles/Invites (Phase 3) are implemented in code, local SQL migrations, and automated unit/mocked tests. Live hosted database setup and Phase 4+ features are still pending.

---

## 2. Technology Stack (Verified from `package.json` & `package-lock.json`)

| Layer | Technology | Installed / Resolved Version |
| --- | --- | --- |
| Framework | Next.js (App Router) | `15.5.31` |
| UI Runtime | React / React DOM | `19.3.1` / `19.3.1` |
| Language | TypeScript (strict mode) | `6.0.3` |
| Styling | Tailwind CSS / `@tailwindcss/postcss` | `4.3.5` / `4.3.5` |
| UI Components | shadcn/ui pattern (`@radix-ui/react-slot`, `@radix-ui/react-dialog`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`) | `1.5.6` / `1.3.8` / `0.7.1` / `2.1.1` / `3.7.3` / `1.97.0` |
| Backend & Auth | Supabase JS / `@supabase/ssr` | `2.121.0` / `0.12.7` |
| Database | PostgreSQL (via Supabase Auth + PostgreSQL) | Managed Supabase *(not yet connected via MCP to target project)* |
| Validation | Zod | `4.6.7` |
| Unit & Component Testing | Vitest / `@vitejs/plugin-react` / React Testing Library / `jest-dom` / `user-event` / `jsdom` | `5.1.2` / `6.4.0` / `16.3.3` / `8.0.0` / `14.6.15` / `29.1.1` |
| Linting & Formatting | ESLint / `eslint-config-next` / Prettier | `9.39.5` / `15.5.31` / `3.10.3` |
| Local Tooling | Node.js / `npm` / Git | `v24.12.0` / `11.6.2` / `2.51.0.windows.2` |
| Source Control | Git & GitHub | `https://github.com/chaitanya2230/project-management` |

*No Prisma, no second backend, no paid APIs, and no service-role client in application runtime.*

---

## 3. Completed Development Phases (Local vs. Hosted Verification)

### Phase 0 — Planning and Architecture
- **Scope delivered:** Product definition, conflict reconciliation log (`001-architecture-baseline.md`), tech stack selection, normalized DB design & Mermaid ERD, RBAC & RLS policy matrix, UI/UX design tokens & guidelines, two-developer collaboration guide, PR template, risk register, and Phases 0–10 roadmap.
- **Implemented locally:** Yes — 11 documents in `docs/` + `.github/pull_request_template.md` (plus this status document).
- **Tested locally:** Manual consistency audit across docs.
- **Verified against hosted Supabase:** Not applicable (docs only).
- **Still pending:** None for Phase 0 documentation.

### Phase 1 — Application Foundation
- **Scope delivered:** Git initialization (`main`), Next.js 15 App Router scaffold, strict TypeScript, Tailwind v4 + light/dark TeamBoard design tokens, shadcn/ui base primitives (`Button`, `Badge`, `Card`, `Separator`, `Sheet`), responsive collapsible sidebar + topbar + mobile drawer, theme toggle, baseline security headers, Vitest + RTL setup, ESLint/Prettier config, `.gitignore`, `.env.example`, `README.md`, extracted & aligned `AGENTS.md` and `.agent/` rules/workflows, and placeholder routes for Dashboard, Projects, Tasks, Team, and Settings (Calendar intentionally omitted until Phase 7).
- **Implemented locally:** Yes.
- **Tested locally:** Yes — `7/7` Phase 1 tests preserved and passing (`tests/constants.test.ts`, `tests/app-shell.test.tsx`); `format`, `typecheck`, `lint`, and `build` pass.
- **Verified against hosted Supabase:** Not applicable (no backend in Phase 1).
- **Still pending:** Automated browser visual check via Chrome DevTools could not connect because Chrome remote debugging was not enabled; manual browser preview works at `http://localhost:3000`.

### Phase 2 — Authentication and Profiles
- **Scope delivered:** Supabase SSR configuration (`env.ts`, `client.ts`, `server.ts`, `middleware.ts`, `src/middleware.ts`), fail-closed protection when env vars are missing, signup (display name, email, password, confirm password, live password strength meter, email confirmation notice), login (generic non-enumerating errors), logout, forgot password (neutral anti-enumeration response), `/auth/callback` PKCE code exchange, `/reset-password`, strict `safeRedirectPath()` helper, protected routes verified via `supabase.auth.getUser()`, `public.profiles` migration (no `email` column) + signup trigger + RLS, and profile viewing/editing on `/settings` (email shown read-only from Supabase Auth, explicitly labeled private). All auth/app routes marked `force-dynamic` so builds never cache unconfigured redirects.
- **Implemented locally:** Yes.
- **Tested locally:** Yes — `32/32` Phase 2 tests passing (`safe-redirect`, `auth-schemas`, `auth-errors`, `auth-actions`, `middleware`, `auth-forms`); `src/` scan confirms zero `SERVICE_ROLE` and zero `dangerouslySetInnerHTML`.
- **Verified against hosted Supabase:** **No.** Read-only `GET /auth/v1/health` returned `200 OK` (`GoTrue v2.201.0`), confirming the publishable key reaches the target project, but migrations are **not** applied yet so live signup, login, email confirmation, recovery, and `profiles` RLS have **not** been tested end-to-end.
- **Still pending:** Apply `20261230000001_auth_profiles.sql`, configure Auth URLs (`Site URL: http://localhost:3000`, Redirect URLs: `http://localhost:3000/auth/callback` & `http://localhost:3000/**`), and execute live Auth + `profiles` RLS tests.

### Phase 3 — Workspaces, Multi-Tenancy, Roles and Invitations
- **Scope delivered:**
  - Workspaces: atomic creation via `create_workspace` RPC (auto-slug retry on collision), workspace switcher with `HttpOnly`/`SameSite=Lax`/`Secure` (prod) hint cookie (always re-verified server-side against `workspace_members`), workspace settings update (`owner`/`admin`), owner-only delete with exact typed-name confirmation, safe generic `404` for missing/unauthorized workspace IDs.
  - Membership & 4 roles (`owner`, `admin`, `member`, `viewer`): centralized RBAC helpers (`src/lib/auth/permissions.ts`), single relational member directory query selecting `display_name`/`avatar_url` only (no emails), role hierarchy enforcement (no self-role edits, `admin` restricted to `member` ↔ `viewer`), member removal/leave with `FOR UPDATE` last-owner protection (allowing workspace `ON DELETE CASCADE`), and atomic `transfer_workspace_ownership` RPC.
  - Invitations (MVP override — built before Projects): 32-byte `crypto.randomBytes` raw tokens returned **once** on creation, SHA-256 `token_hash` persisted only, `token_hash` excluded from `authenticated` `SELECT` grant, `max_uses = 1`, server-generated exact 7-day expiry (`DEFAULT (now() + interval '7 days')`, `CHECK (expires_at = created_at + interval '7 days')`), no `owner` invites, `admin` limited to `member`/`viewer` invites and revokes, soft revoke only, `Referrer-Policy: no-referrer` + `Cache-Control: no-store` on `/invite/[token]`, signed-out visitors see zero workspace metadata, and `FOR UPDATE`-locked `preview_workspace_invite` / `accept_workspace_invite` RPCs (existing members keep their role without burning the link).
  - Workspace routes: `/workspaces/new`, `/workspaces/[workspaceId]/{dashboard,team,settings,projects,tasks}` (`projects` & `tasks` are placeholders only), and `/invite/[token]`.
- **Implemented locally:** Yes.
- **Tested locally:** Yes — `28/28` Phase 3 tests passing (`permissions`, `invite-tokens`, `workspace-actions`, `invite-actions`, `workspace-ui`, `migration-security` static SQL invariants).
- **Verified against hosted Supabase:** **No.** Mocked tests and static SQL assertions do **not** verify live PostgreSQL RLS. Live multi-account RLS, role enforcement, last-owner concurrency, and concurrent single-use invite acceptance remain **NOT RUN**.
- **Still pending:** Resolve Supabase MCP org mismatch, apply Migrations 1–3 with explicit approval, and complete live PostgreSQL/RLS security audit.

---

## 4. Database and Migration Status

### Local Migration Files (Sequential, Immutable, Not Applied Yet)

| Order | Filename | Purpose | Hosted Status |
| --- | --- | --- | --- |
| 1 | `supabase/migrations/20261230000001_auth_profiles.sql` | Creates `private` schema, `private.set_updated_at()`, `private.prevent_profile_immutable_edits()`, `public.profiles` (**no `email` column**), RLS + column-level `UPDATE` grant, and `private.handle_new_user()` trigger on `auth.users`. | **Not applied** |
| 2 | `supabase/migrations/20261230000002_workspaces_and_roles.sql` | Creates `public.workspaces` and `public.workspace_members` (composite PK + indexes), 4 `private` anti-recursion `SECURITY DEFINER` helpers (`SET search_path = ''`, reading `auth.uid()` directly), immutability triggers, `FOR UPDATE` `prevent_last_owner_loss` trigger, RLS + column grants (no direct `INSERT`), extends `profiles` `SELECT` to shared teammates, and atomic `create_workspace` / `transfer_workspace_ownership` RPCs. | **Not applied** |
| 3 | `supabase/migrations/20261230000003_workspace_invites.sql` | Creates `public.workspace_invites` (`token_hash` unique 64-hex, `role` in `admin`/`member`/`viewer`, `max_uses = 1`, partial active-expiry index), immutability trigger, RLS + column grants (**excludes `token_hash` from `SELECT`**, no `DELETE`), and `FOR UPDATE`-locked `preview_workspace_invite` / `accept_workspace_invite` RPCs. | **Not applied** |

*Also present:* `supabase/seed.sql` (comment-only safe placeholder — no destructive SQL).

### Mandatory Invitation Expiry Fix (Completed in Migration 3 & App Code)
A Node.js-vs-PostgreSQL clock-skew issue was caught during inspection and fixed locally:
1. `expires_at` is generated solely by PostgreSQL: `DEFAULT (now() + interval '7 days')`.
2. Table check constraint tightened to exact window: `CHECK (expires_at = created_at + interval '7 days')`.
3. `expires_at` removed from `GRANT INSERT (...)` on `public.workspace_invites` for `authenticated`.
4. Application-supplied `expires_at` removed from `createInviteAction` (`src/features/invites/actions.ts`).
5. `expires_at` removed from `workspace_invites.Insert` in `src/types/database.ts`.
6. Unit and static SQL tests updated (`tests/invite-actions.test.ts`, `tests/migration-security.test.ts`).

### Current Hosted Supabase Connection Status
- **Read-only REST health check (using publishable key in `.env.local`):** `GET /auth/v1/health` → `200 OK` (`GoTrue v2.201.0`). Tables `profiles`, `workspaces`, `workspace_members`, and `workspace_invites` all returned `404` (not created yet).
- **Supabase MCP plugin mismatch (unresolved):**
  - Currently authenticates to the **wrong** organization **`getintern`** (`wdlfyfcqiudmvhhyktjl`), exposing only **`ywoqijvjuprxoodihyjm`** (`chaitanya2230's Project`, status: `INACTIVE`).
  - **Intended organization:** `SmartDoc`.
  - **Intended project ID:** `xrjagmmyijaoywtbwqxe` (`https://xrjagmmyijaoywtbwqxe.supabase.co`).
  - Queries against `xrjagmmyijaoywtbwqxe` return `MCP error -32600: You do not have permission to perform this action`.
  - **No database changes or migrations were applied to either project.**
- **Minor hardening note in Migration 1:** `private.set_updated_at()` and `private.prevent_profile_immutable_edits()` lack explicit `REVOKE EXECUTE ... FROM PUBLIC, anon, authenticated` (`anon` has no `USAGE` on `private`, so schema isolation blocks access; can be tightened in a future forward migration).

---

## 5. Testing and Quality Status

Latest successful local validation run (after the `expires_at` fix):

| Check | Command | Result | Details |
| --- | --- | --- | --- |
| Formatting | `npm run format` | **PASS** (exit `0`) | All `src/`, `tests/`, and config files formatted cleanly |
| TypeScript | `npm run typecheck` | **PASS** (exit `0`) | Strict mode (`noUncheckedIndexedAccess: true`), 0 errors |
| ESLint | `npm run lint` | **PASS** (exit `0`) | 0 errors, 0 warnings |
| Unit & Component Tests | `npm run test` | **PASS** (exit `0`) | **14/14 test files, 67/67 tests passing** (Phase 1: `7`, Phase 2: `32`, Phase 3: `28`) |
| Production Build | `npm run build` | **PASS** (exit `0`) | Loaded `.env.local`; all `18` app/auth/workspace/invite routes compiled as `ƒ (Dynamic)`, only `/_not-found` static |
| Dependency Audit | `npm audit` | **2 known findings** (exit `1`) | `postcss <= 8.5.22` (**high**: `GHSA-qx2v-qp2m-jg93`, `GHSA-6g55-p6wh-862q`, `GHSA-fxqj-rqcc-2cmp`, `GHSA-r28c-9q8g-f849`) bundled transitively under `next@15.5.31` (1 moderate + 1 high total). Suggested fix requires breaking major upgrade to `next@16.5.3`; **`--force` was NOT run**. |
| Integration (Mocked) | Included in `npm run test` | **PASS** | Server Actions, middleware, and static SQL policy invariants mocked/checked locally |
| Live PostgreSQL RLS & Hosted Auth Tests | — | **NOT RUN** | Blocked until Supabase MCP connects to `xrjagmmyijaoywtbwqxe` and migrations are approved & applied |
| Security source scan | PowerShell `Select-String` | **PASS** | `0` matches in `src/` for `SERVICE_ROLE`, `dangerouslySetInnerHTML`, or `console.log(` |

*Non-blocking tool notices:* Vitest prints a `__dirname` config-loader warning for `vitest.config.mts` (`import.meta.dirname` recommended); ESLint 9 carries a deprecation notice (kept for `eslint-config-next@15` compatibility).

---

## 6. Features Remaining (Aligned to `docs/DEVELOPMENT_ROADMAP.md`)

- **Phase 4 — Projects (Not started):**
  - `projects` table (`workspace_id`, `UNIQUE (id, workspace_id)`, RLS — workspace-wide visibility, **no `project_members` table**).
  - Project CRUD (create, view, edit, delete), archive & restore, read-only behavior inside archived projects (confirm policy).
  - Project overview page (shell wired in Phase 4, live task counts in Phase 5).
  - Role enforcement (`owner`/`admin` any; `member` own created; `viewer` read-only).
- **Phase 5 — Tasks, List View & Kanban (Not started):**
  - `tasks` table (`workspace_id`, composite FK `(project_id, workspace_id) → projects(id, workspace_id)`, `status` in `todo`/`in_progress`/`done`, `priority` in `low`/`medium`/`high`/`urgent`, `position`, trigger-validated `assignee_id` in workspace, `due_date`).
  - Task CRUD, assignment, Task Detail Drawer, live overview & dashboard progress counts.
  - Task list view with URL-synced basic filters (`status`, `priority`, `assignee`, `due_date`), allow-listed sort, and pagination (25/page).
  - 3-column Kanban board (`To Do`, `In Progress`, `Done`) with drag-and-drop plus accessible keyboard/menu move controls and rollback on error.
- **Phase 6 — Collaboration (Post-MVP):**
  - Task comments (`task_comments`), activity feed (`activity_events`), in-app notifications (`notifications`), private file attachments (`task_attachments` + private Storage bucket + signed URLs), optional `project_members`.
- **Phase 7 — Calendar & Planning (Post-MVP):**
  - Activate `Calendar` navigation slot, month/week calendar, milestones, subtasks (`parent_task_id`), task dependencies with cycle prevention.
- **Phase 8 — Reporting & Advanced Productivity (Post-MVP):**
  - Time tracking, Gantt/timeline, reports & CSV exports (formula-injection safe), project templates, custom statuses, global FTS search & saved views.
- **Phase 9 — Testing, Security Hardening & Free-Tier Deployment (Not started):**
  - GitHub Actions CI (`lint`, `typecheck`, `test`, `build`), Playwright E2E smoke tests, full security review (`.agent/workflows/security-review.md`), backup/restore runbook, CSP tightening, free-tier hosting terms check (note: Vercel Hobby restricts commercial use).
- **Phase 10 — Optional AI Capabilities (Not started / Optional):**
  - Human-confirmed project plan proposals, task breakdown, status drafts, schedule-risk hints — strictly optional; core app works without AI keys.

---

## 7. Current Blockers

1. **Supabase MCP OAuth mismatch:** Connected to `getintern` / `ywoqijvjuprxoodihyjm` (`INACTIVE`) instead of `SmartDoc` / `xrjagmmyijaoywtbwqxe`.
2. **SmartDoc project access unconfirmed via MCP:** Cannot inspect hosted catalog or execute migrations until OAuth connects to `SmartDoc` (requires manual disconnect/reconnect in Antigravity Plugins Manager using the browser account that owns `SmartDoc`).
3. **Hosted migrations not yet applied:** All 3 migration files exist locally only.
4. **Live database security verification pending:** Live signup/login/recovery, PostgreSQL RLS, 4-role RBAC, last-owner concurrency, and concurrent single-use invite acceptance have not been run against `xrjagmmyijaoywtbwqxe`.
5. **Previously exposed Supabase secret key (user action):** A Supabase secret key was pasted in an earlier chat message. It was never written, stored, or used in this project, and **must be rotated/revoked** in the Supabase Dashboard.
6. **Transitive `postcss` / `next@15.5.31` audit advisories:** Fix requires breaking upgrade to `next@16.5.3`; deferred pending explicit approval.
7. **Automated browser check:** Chrome remote debugging (`DevToolsActivePort`) was not enabled on the local machine; manual localhost preview works.
8. **OneDrive folder location (minor):** Repo sits inside `OneDrive\Desktop\...`, which can occasionally lock/slow `node_modules` or `.next` builds on Windows.

---

## 8. Next Steps and Recommended Execution Order

1. Rotate/revoke the previously exposed Supabase secret key in Supabase Dashboard (do not share keys in chat).
2. Disconnect and reconnect the **Supabase** plugin in Antigravity Plugins Manager, selecting the **`SmartDoc`** organization/account (reload MCP / restart window if old token remains cached).
3. Verify `list_organizations` shows **`SmartDoc`** and `list_projects` shows **`xrjagmmyijaoywtbwqxe`**.
4. Inspect the live database state (read-only) for any conflicts.
5. Obtain explicit user approval to apply Migrations `000001` → `000002` → `000003` (additive only; never reset DB).
6. Configure Auth URL allow-list (`Site URL: http://localhost:3000`, Redirect URLs: `http://localhost:3000/auth/callback` & `http://localhost:3000/**`) and execute live Auth, RLS, 4-role RBAC, last-owner, and concurrent single-use invite acceptance tests (using temporary test accounts/workspaces and cleaning up only those rows).
7. Begin **Phase 4 — Projects** (migration `000004` + CRUD + archive/restore + overview shell + tests).
8. Complete **Phase 5 — Tasks, List View (basic filters), Kanban & Live Overview** (MVP exit gate).
9. Run optional **Phase 9 MVP Deployment Pass** (CI, full security audit, backup runbook, free-tier host terms check) before Phases 6–8 & 10.
10. Evaluate a planned upgrade from `next@15.5.31` to `next@16.x` to clear the transitive `postcss` audit advisories when ready.

---

## 9. GitHub Publication Status

- **Target repository:** `https://github.com/chaitanya2230/project-management`
- **Target branch:** `main`
- **Backup branch:** `backup-before-teamboard-replacement` *(created from the pre-replacement remote `main` before replacing `origin/main` — never delete this branch)*
- **Commit message:** `Initial TeamBoard project setup`
- **Replacement status:** Replacing remote `origin/main` with a clean initial snapshot of the local TeamBoard project (including `docs/TEAMBOARD_PROJECT_STATUS.md`, excluding `.env.local`, secrets, `node_modules/`, `.next/`, and local source archives).
- **Exact commit hash & push verification:** Recorded by Git (`git log -1 origin/main`) and reported in the publication completion report *(a file inside a commit cannot embed its own commit SHA without amending itself)*.

---

## 10. Handoff Instructions (For Future Developers & AI Agents)

### Read First
- `AGENTS.md` and `.agent/rules/` — repository-wide scope, architecture, security, and $0 free-tier rules.
- `docs/decisions/001-architecture-baseline.md` — locked user overrides (takes priority over older starter docs).
- `docs/architecture/DATABASE_DESIGN.md` & `AUTHORIZATION_DESIGN.md` — normalized schema, RLS matrix, and anti-recursion pattern.
- `docs/CONTRIBUTING.md` — two-developer module split, PR workflow, and single-author migration lock.

### Important File Map
- `supabase/migrations/` — immutable sequential SQL migrations (`000001`–`000003`).
- `src/lib/supabase/{env,client,server,middleware}.ts` & `src/middleware.ts` — Supabase SSR & fail-closed route guard.
- `src/lib/auth/{safe-redirect,permissions}.ts` — open-redirect protection & centralized 4-role RBAC helpers.
- `src/features/auth/` — signup, login, logout, recovery, reset, and `profiles` CRUD.
- `src/features/workspaces/` — workspace cookie hint, queries, RPC actions, settings & member management UI.
- `src/features/invites/` — CSPRNG token generator, SHA-256 hashing, actions, invite manager & accept UI.
- `src/app/workspaces/[workspaceId]/` — verified multi-tenant workspace shell & pages.
- `src/app/invite/[token]/page.tsx` — `no-referrer` / `no-store` invite acceptance route.
- `tests/` — 14 Vitest + RTL test files (`67` tests).

### Required Local Environment Variables (Names Only — Never Commit Values)
Copy `.env.example` to `.env.local` and supply:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` *(publishable/anon key only — never a secret/service-role key)*
- `NEXT_PUBLIC_APP_URL` (`http://localhost:3000` for local dev)

### Rules — What Must NOT Be Changed Without Approval
- Do **not** edit, delete, or reorder already-authored migrations (`000001`–`000003`) or reset the hosted DB.
- Do **not** add an `email` column to `public.profiles` or return teammate emails in member lists.
- Do **not** store raw invite tokens, allow `owner` invites, or weaken single-use / server-generated 7-day expiry checks.
- Do **not** create `project_members` during MVP (all workspace members see all workspace projects).
- Do **not** expose `SUPABASE_SERVICE_ROLE_KEY` to browser code or normal app runtime.
- Do **not** run `npm audit fix --force`, enable paid services/billing, or delete the `backup-before-teamboard-replacement` branch.
- Do **not** skip, delete, or weaken any of the `67` existing passing tests.

### Exact Next Task
Fix Supabase MCP OAuth access to **`SmartDoc` / `xrjagmmyijaoywtbwqxe`**, get explicit approval to apply `000001` → `000002` → `000003`, run the live Auth + PostgreSQL RLS + concurrent-invite verification suite, and only then start **Phase 4 — Projects**.
