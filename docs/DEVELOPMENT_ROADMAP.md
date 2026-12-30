# TeamBoard — Development Roadmap (Phases 0–10)

> **Status:** Phase 0 Draft — Pending User Approval  
> **Sequencing Override Note:** Per your earlier locked decision, **copyable-link Invites (single-use, 7-day expiry)** are built in **Phase 3 (right after workspaces, before Phase 4 Projects)**, and **basic task list filters** are built in **Phase 5**. **`project_members`**, **activity feed**, **calendar**, **reports**, and **AI** remain post-MVP.

---

## Phase Overview

### Phase 0 — Discovery, Requirements & Architecture *(Current Phase)*
- **Objectives:** Transform idea into an implementation-ready spec, establish rules, schema design, security model, UI direction, team workflow, and risk register.
- **Features:** Documentation only (zero application code or migrations).
- **Dependencies:** User inputs, harness zip, and project guide.
- **Deliverables:** `docs/PROJECT_BRIEF.md`, `REQUIREMENTS.md`, `UI_GUIDELINES.md`, `CONTRIBUTING.md`, `DEVELOPMENT_ROADMAP.md`, `RISK_REGISTER.md`, `docs/architecture/*.md`, `docs/decisions/001-architecture-baseline.md`, `.github/pull_request_template.md`.
- **Ownership:** Developer A (lead) + User (approver).
- **Testing:** Manual consistency review across all docs + conflict audit.
- **Acceptance Criteria:** All 11 required docs + PR template exist, conflicts with earlier decisions are explicitly surfaced, zero code/migrations written.
- **Exit Gate:** **Explicit user approval** of product scope, architecture, DB schema, and permission rules.

### Phase 1 — Repository Foundation & Application Shell
- **Objectives:** Initialize Git and a clean, working Next.js + TypeScript + Tailwind CSS + shadcn/ui project using `npm`.
- **Features:** Extract & align harness files (`AGENTS.md`, `.agent/`, `README.md`, `.env.example`), `.gitignore` (excluding `.env*`, `.zip`, `.docx`), baseline security headers in `next.config.ts`, Vitest config, theme tokens (light/dark), minimal starter shell + `src/lib/constants.ts`.
- **Dependencies:** Phase 0 approval.
- **Deliverables:** Runnable app shell, CI-ready scripts (`lint`, `typecheck`, `test`, `build`), Git repo initialized on `main`, initial commit pushed to private GitHub repo.
- **Ownership:** Developer A.
- **Testing:** `npm run lint`, `npm run typecheck`, `npm test` (constants smoke test), `npm run build`.
- **Acceptance Criteria:** All 4 checks pass; zero secrets or source `.zip`/`.docx` files in Git; `.env.example` contains placeholders only.
- **Exit Gate:** Clean initial commit reviewed and approved on `main`.

### Phase 2 — Authentication & `profiles`
- **Objectives:** Implement secure Supabase Auth with `@supabase/ssr` and create `public.profiles` + RLS from day one.
- **Features:** Sign up, sign in, sign out, forgot/reset password, `/auth/callback`, protected route redirects, session refresh proxy/middleware, `profiles` table (no email) + signup trigger + edit profile page.
- **Dependencies:** Phase 1 + free hosted Supabase dev project credentials in `.env.local` + Auth redirect URLs configured.
- **Deliverables:** Supabase client helpers (`browser`, `server`, `middleware`), Auth pages & Server Actions, Migration 1 (`private` schema + `profiles` + RLS), updated `src/types/database.ts`.
- **Ownership:** Developer A.
- **Testing:** Unit tests for validation/safe-redirect helpers; manual E2E for signup/login/logout/password reset; RLS tests (`anon`, User A vs User B).
- **Acceptance Criteria:** Unauthenticated visitors cannot reach private pages; signup auto-creates `profiles`; User A cannot read/edit User B's profile; external `?next=` redirects blocked; all 4 checks pass.
- **Exit Gate:** Auth & `profiles` RLS verified with 2 test accounts on dev DB.

### Phase 3 — Workspace Tenancy, Membership, Roles & Invites
- **Objectives:** Establish multi-tenant isolation (`workspaces`, `workspace_members`), 4-role RBAC, and **copyable-link Invites** *(MVP override — built before Projects)*.
- **Features:**
  - *3A — Workspaces & Roles:* `create_workspace` atomic RPC, switch/update/delete workspace, member directory (`display_name` + role only — no emails), role updates (hierarchy enforced, no self-promotion), leave/remove member, `transfer_workspace_ownership` RPC, last-owner trigger.
  - *3B — Invites by Copyable Link:* `workspace_invites` table (SHA-256 `token_hash`, `max_uses = 1`, 7-day expiry, roles `admin`/`member`/`viewer` — never `owner`), locked atomic `preview` & `accept` RPCs, `/invite/[token]` (`Referrer-Policy: no-referrer`, `no-store`), Team page invite generator (shown once) + list + revoke.
- **Dependencies:** Phase 2.
- **Deliverables:** Migration 2 (`private` anti-recursion helpers + `workspaces` + `workspace_members` + RLS), Migration 3 (`workspace_invites` + RPCs + RLS), workspace/team/invite UI & Server Actions, Workspace Shell layout (Dashboard, Projects, Tasks, Team, Settings — Calendar omitted for MVP).
- **Ownership:** Developer A (migrations, RLS, RPCs, Server Actions, Team/Invites UI).
- **Testing:** Unit tests for token hashing & role hierarchy helpers; multi-account RLS matrix testing (outsider, `viewer`, `member`, `admin`, `owner`, `anon`); invite concurrency/expiry/revoke/already-member tests.
- **Acceptance Criteria:** Creator becomes `owner`; outsiders see zero rows; last owner cannot be removed/demoted; single-use 7-day invite works once and fails after use/expiry/revocation; existing members don't burn an invite or lose their role; zero emails exposed.
- **Exit Gate:** Full workspace + invite isolation verified; `src/types/database.ts` refreshed for Developer B.

### Phase 4 — Projects Module & Overview Shell
- **Objectives:** Build workspace-scoped Projects CRUD and archiving (no `project_members` table — all workspace members see all projects).
- **Features:** Create, view, edit, archive/restore, delete projects; Active/Archived toggle; project cards & overview shell (live counts finished in Phase 5); loading/empty/error states.
- **Dependencies:** Phase 3 (`workspace_members` & `src/types/database.ts`).
- **Deliverables:** Migration 4 (`projects` with `UNIQUE (id, workspace_id)` + RLS), Projects Server Actions & Zod schemas, `/projects` and `/projects/[projectId]` routes.
- **Ownership:** Developer B (UI & feature logic) + Developer A (migration/RLS review & sign-off).
- **Testing:** Validation unit tests; RLS tests (`viewer` read-only, `member` edits own projects only, `admin`/`owner` edit/delete any, outsider denied).
- **Acceptance Criteria:** All workspace members view all workspace projects; `viewer` blocked in UI, server & DB; Member B cannot edit Member A's project; checks pass.
- **Exit Gate:** Projects CRUD + RLS reviewed and merged to `main`.

### Phase 5 — Tasks, List View (with Basic Filters), Kanban & Live Overview *(Completes MVP)*
- **Objectives:** Deliver full task workflows across List, Kanban, and Overview on one consistent dataset.
- **Features:**
  - *5A — Tasks & Overview:* `tasks` table (`workspace_id`, composite FK to `projects`, `status` in `todo`/`in_progress`/`done`, `priority`, `position`, `assignee_id` workspace-member trigger, `due_date`), task CRUD + Task Detail Drawer + live Project Overview & Dashboard metrics.
  - *5B — List View & Basic Filters:* URL-synced filters (status, priority, assignee, due date), basic search, allow-listed sorting, pagination (25/page), cross-project `/tasks` view.
  - *5C — Kanban Board:* 3-column drag-and-drop (`@dnd-kit/core`, justified lightweight free dep) + accessible `Move to…` menu, persistent ordering with server rebalance & rollback on error.
- **Dependencies:** Phase 4.
- **Deliverables:** Migration 5 (`tasks` + triggers + indexes + RLS), Task Server Actions, List/Filter/Kanban/Drawer/Overview UI, unit & RLS tests.
- **Ownership:** Developer B (UI, actions, Kanban) + Developer A (migration/RLS sign-off & integration testing).
- **Testing:** Unit tests for filter parser, position calc/rebalance, overdue logic; RLS tests (cross-workspace FK, non-member assignee, `viewer` read-only, `member` delete own only); desktop & mobile QA.
- **Acceptance Criteria:** List, Kanban, and Overview show identical live counts; drag-and-drop & keyboard move persist; filters survive refresh; invalid assignee/cross-workspace links rejected by DB; MVP complete!
- **Exit Gate:** All MVP acceptance criteria in [PROJECT_BRIEF.md](PROJECT_BRIEF.md) verified end-to-end with 2+ accounts.

### Phase 6 — Collaboration Features *(Post-MVP)*
- **Objectives:** Add team communication and optional private-project controls.
- **Features:** `task_comments`, `activity_events`, `notifications`, `task_attachments` (private Supabase Storage bucket, size/MIME limits, signed URLs), optional `project_members`.
- **Dependencies:** Phase 5 MVP exit gate + storage quota check.
- **Deliverables:** Migrations, private bucket policies, Drawer collaboration tabs, Topbar notification bell, activity feed panel.
- **Ownership:** Developer A (storage policies, `project_members` RLS, notifications infra) + Developer B (comments, UI, attachments UX).
- **Testing:** XSS tests, file MIME/size rejection tests, signed-URL unauthorized access tests, cross-workspace isolation tests.
- **Exit Gate:** Security review passes; zero public buckets; storage stays well inside free-tier limits.

### Phase 7 — Calendar & Planning *(Post-MVP)*
- **Objectives:** Add time-based planning views.
- **Features:** Activate `Calendar` navigation slot, month/week task calendar, `milestones`, subtasks (`parent_task_id`), `task_dependencies` (with cycle check).
- **Dependencies:** Phase 5 (and ideally Phase 6).
- **Ownership:** Developer B (UI/logic) + Developer A (migration/RLS review).
- **Testing:** Month boundary & timezone tests, cycle-prevention unit tests, RLS checks.
- **Exit Gate:** Accurate date rendering and cycle-free dependencies across desktop/mobile.

### Phase 8 — Reporting & Advanced Productivity *(Post-MVP)*
- **Objectives:** Support heavier team workflows and analytics.
- **Features:** `time_entries`, Gantt/timeline view, reports & CSV export (formula-injection safe), `project_templates`, custom `project_statuses`, global FTS search & `saved_views`.
- **Dependencies:** Phase 7.
- **Ownership:** Split per module (A: query perf/indexes/exports; B: UI/charts/templates).
- **Testing:** Export sanitization, query index plans (`EXPLAIN`), pagination/scale checks.
- **Exit Gate:** No N+1 queries or unbounded exports; performance smooth under realistic seed volume.

### Phase 9 — Testing, Security Hardening & Free-Tier Deployment
- **Objectives:** Full MVP (or release) verification, security audit, CI, and eligible free-tier deployment. *(Note: can run right after Phase 5 if deploying MVP before Phases 6–8!)*
- **Features:** GitHub Actions CI (`lint`, `typecheck`, `test`, `build`), Playwright E2E smoke tests, full `.agent/workflows/security-review.md` audit, backup/export runbook, free-tier hosting check (verify Vercel Hobby non-commercial terms vs alternatives), preview deploy & smoke test, production promotion.
- **Dependencies:** Target release feature phase complete + explicit user sign-off on host & terms.
- **Ownership:** Developer A (lead) + Developer B (E2E & QA).
- **Testing:** Automated CI, full RLS matrix, dependency audit (`npm audit`), responsive/accessibility sweep, live preview smoke test with 2 separate accounts.
- **Exit Gate:** Zero Critical/High security findings, CI green, backup/restore documented, free-tier limits checked and approved.

### Phase 10 — Optional AI Capabilities *(Post-MVP / Optional)*
- **Objectives:** Add optional human-in-the-loop planning assistants without making TeamBoard depend on paid AI APIs.
- **Features:** Project plan proposal, goal-to-task breakdown, weekly status draft, overdue/risk summary, notes-to-action-items (all require human approval before saving).
- **Dependencies:** Phase 9 + explicit user approval for any model provider/cost/privacy transfer.
- **Ownership:** Developer A (server endpoint, auth/quota guardrails, opt-in) + Developer B (proposal preview UI).
- **Testing:** App works identically with AI disabled; prompt-injection & authorization boundary tests (AI can only see caller's workspace).
- **Exit Gate:** Core workflows unaffected when AI key is absent; zero automatic unapproved writes.

---

## Trackable Development Checklist

- [ ] **Phase 0:** Docs reviewed & approved by user (exit gate)
- [ ] **Phase 1:** Repo scaffold, harness aligned, checks passing, initial commit
- [ ] **Phase 2:** Auth, password recovery, `profiles` + RLS verified
- [ ] **Phase 3A:** Workspaces, `workspace_members`, 4 roles, last-owner rule + RLS verified
- [ ] **Phase 3B:** Copyable single-use 7-day invites + atomic RPCs + RLS verified
- [ ] **Phase 4:** Projects CRUD, archiving, overview shell + RLS verified
- [ ] **Phase 5A:** Tasks CRUD, assignment, drawer, live overview + RLS verified
- [ ] **Phase 5B:** Task list view + URL-synced basic filters + pagination
- [ ] **Phase 5C:** 3-column Kanban board + keyboard/menu fallback + rollback
- [ ] **Phase 9 (MVP deploy pass, optional before Phase 6):** CI, security review, backup runbook, free-tier deploy
- [ ] **Phase 6:** Collaboration (comments, activity, notifications, attachments, optional `project_members`)
- [ ] **Phase 7:** Calendar, milestones, subtasks, dependencies
- [ ] **Phase 8:** Time tracking, Gantt, reports/exports, templates, custom statuses, search/saved views
- [ ] **Phase 10:** Optional AI assistance (only after cost & privacy approval)
