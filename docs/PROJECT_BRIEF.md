# TeamBoard — Project Brief

> **Status:** Phase 0 Draft — Pending User Approval  
> **Working Product Name:** TeamBoard *(temporary; original identity — not affiliated with or copied from Freedcamp)*

## 1. Vision

Build an original, responsive, multi-user project and team management web application where teams organize workspaces, projects, and tasks in one secure place. Workflows are inspired by general project-management patterns while using an original name, design system, copy, and implementation.

## 2. Locked Product & Technical Decisions

These user decisions override any older wording found inside `antigravity_harness_files.zip` or `project_management_platform_complete_plan_with_harness.docx`.

| Decision | Locked Choice |
| --- | --- |
| Working name | **TeamBoard** (temporary) |
| Stack | Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui, Supabase (Auth + PostgreSQL), `@supabase/supabase-js`, `@supabase/ssr`, Git + GitHub |
| Package manager | `npm` |
| Development database | One free hosted Supabase development project for now *(migrations + safe seed placeholder kept ready for future local Docker fallback)* |
| Operating budget | **$0 free-tier target** — no paid plans, billing, APIs, or subscriptions without explicit approval |
| Roles | 4 workspace roles: `owner`, `admin`, `member`, `viewer` |
| `profiles` table | Created in the Authentication phase (Phase 2), with RLS enabled immediately |
| Teammate emails | **Private** — do not store/expose emails in `profiles` or team lists during MVP |
| Invites | Copyable-link invites in **MVP**, **single-use**, **expire after 7 days**, built right after workspaces and before projects/tasks |
| Project visibility | **All workspace members can see all projects**; no `project_members` table in MVP |
| Task statuses | 3 statuses: `todo`, `in_progress`, `done` |
| Task priorities | 4 levels: `low`, `medium`, `high`, `urgent` |
| Member permissions | `member` can create projects/tasks, edit projects they created, edit workspace tasks, and delete tasks they created; `viewer` is read-only |
| Out of MVP | Comments, activity feed, notifications, file attachments, calendar, milestones, subtasks, dependencies, time tracking, Gantt charts, reports/exports, templates, custom statuses, global search, saved views, AI features, and `project_members` |

## 3. Core MVP Scope

- **Authentication (Phase 2):** Sign up, sign in, sign out, forgot/reset password, protected routes, `profiles` table + RLS.
- **Workspaces & Roles (Phase 3):** Create/switch/update/delete workspaces, member list (`display_name` + role only), role management with hierarchy rules, leave/remove member, last-owner protection.
- **Invites by Copyable Link (Phase 3):** Generate single-use, 7-day-expiring copyable invite links (hashed tokens only), list/revoke active invites, accept invite for signed-in or signed-out visitors.
- **Projects (Phase 4):** Create, view, edit, archive/restore, and delete projects; project overview with progress counts.
- **Tasks, List View & Kanban (Phase 5):** Full task CRUD (`title`, `description`, `assignee_id`, `status`, `priority`, `due_date`, `position`), task list view with basic URL-synced filters (`status`, `priority`, `assignee`, `due_date`), and 3-column Kanban board with drag-and-drop plus accessible keyboard/dropdown controls.
- **UI & Quality Foundations:** Responsive light/dark UI, loading/empty/error states, server-side validation, tested Supabase RLS, automated checks (`lint`, `typecheck`, `test`, `build`), and free-tier deployment readiness.

## 4. Later Phases

1. **Collaboration (Phase 6):** Task comments, activity feed, in-app notifications, private file attachments, and optional `project_members` restriction model.
2. **Calendar & Planning (Phase 7):** Calendar view, milestones, subtasks, and task dependencies.
3. **Reporting & Productivity (Phase 8):** Time tracking, Gantt/timeline, reports/exports, project templates, custom statuses, global search, and saved views.
4. **Optional AI Capabilities (Phase 10):** Project plan proposals, task breakdown, status summaries, schedule-risk hints, and notes-to-actions — always optional, human-confirmed, and never bypassing authorization.

## 5. MVP Acceptance Criteria

- A new user can sign up, sign in, sign out, and recover a forgotten password.
- A signed-in user can create a workspace and automatically becomes its `owner`.
- An `owner` or `admin` can generate a single-use, 7-day copyable invite link and a second user can join with the exact invited role.
- Expired, revoked, tampered, or already-used invite links fail safely.
- All workspace members can view all workspace projects and tasks; `viewer` users cannot mutate data anywhere (UI, server, or database).
- Authorized users can create/edit/archive projects and create/edit/delete/assign tasks across `todo`, `in_progress`, and `done`.
- Task list (with basic filters), Kanban board, and project overview stay consistent on the same database records.
- Teammate emails are never exposed in `profiles` or workspace member lists.
- Users outside a workspace cannot read or modify that workspace's data (verified via automated/repeatable RLS checks with separate accounts).
- Lint, typecheck, tests, and production build pass with zero secrets committed to Git.

## 6. Explicit MVP Non-Goals

- Feature parity with Freedcamp or other enterprise PM suites.
- Paid transactional email delivery (invite links are copyable; password-reset emails use Supabase free-tier auth mail for dev/testing).
- Per-project private access (`project_members` table).
- Real-time multi-cursor collaboration (refresh/revalidation is acceptable for MVP).
- Custom paid domains, paid monitoring, paid AI APIs, public integrations marketplace, or native mobile apps.

## 7. Related Documentation

- [REQUIREMENTS.md](REQUIREMENTS.md) — Detailed functional specs & Given/When/Then criteria
- [UI_GUIDELINES.md](UI_GUIDELINES.md) — Original TeamBoard visual system & UX specs
- [CONTRIBUTING.md](CONTRIBUTING.md) — Two-developer workflow, ownership & migration rules
- [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md) — Phased plan (Phases 0–10) & checklist
- [RISK_REGISTER.md](RISK_REGISTER.md) — Security, architecture, team & free-tier risks
- [SYSTEM_ARCHITECTURE.md](architecture/SYSTEM_ARCHITECTURE.md) — System & flow diagrams
- [DATABASE_DESIGN.md](architecture/DATABASE_DESIGN.md) — Schema, ERD & RLS policy matrix
- [AUTHENTICATION_DESIGN.md](architecture/AUTHENTICATION_DESIGN.md) — Supabase Auth & session design
- [AUTHORIZATION_DESIGN.md](architecture/AUTHORIZATION_DESIGN.md) — RBAC & RLS enforcement model
- [001-architecture-baseline.md](decisions/001-architecture-baseline.md) — Architecture & conflict decisions
