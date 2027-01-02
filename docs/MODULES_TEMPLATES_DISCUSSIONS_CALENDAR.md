# Project Templates, Project Discussions & Project Calendar

This document describes the architecture, database migrations, RLS policies, local development setup, testing, and deployment checklist for Milestones 1–3 on **TeamBoard**.

---

## 1. Project Templates (`src/features/templates/`)

- **Routes:**
  - `/workspaces/[workspaceId]/templates` — Dashboard (`Workspace Templates`, `My Templates`, `Archived`), search, category filter, sort (`Recently updated`, `Name A–Z`), Preview modal, Duplicate, Archive/Restore, Delete.
  - `/workspaces/[workspaceId]/templates/[templateId]` — Read-only preview / structure editor (task lists, tasks, subtasks, dates, milestones, dependencies, module toggles, visibility, color).
  - `/workspaces/[workspaceId]/templates/[templateId]/use` — 5-step creation wizard (Project Info → Structure Selection → Date Handling → Assignment Handling → Review & Confirm).
- **Entry points:** Linked from Projects page header, Create Project (`From scratch` / `From template`), Project Detail (`Save as template`), Dashboard, and Workspace Settings (`Manage System — Project Templates`). Primary 5-item sidebar stays unchanged.
- **Creation & Copying Rules:**
  - Supports **Blank Template**, **From Existing Project**, and **Duplicate Existing Template**.
  - Copies only reusable structure: project description/color/enabled modules, task lists, tasks, subtasks, priorities, statuses, milestones, finish-to-start dependencies, optional dates, and optional assignees (default off).
  - Never copies comments, discussions, activity history, notifications, attachments, time entries, saved views, emails, or secrets.
  - Never assigns tasks to users outside the destination workspace.
- **Date Handling:**
  - `Keep Original Dates`: preserves stored dates without inventing dates for undated items.
  - `Clear Dates`: clears task dates; skips milestones unless an explicit fallback target date is provided (since `milestones.due_date` is `NOT NULL`).
  - `Shift Dates`: anchors on the earliest dated item, preserving relative intervals and task durations, with optional weekend skipping (`Mon–Fri`).
- **Atomicity & Idempotency:**
  - Uses `public.create_project_from_template(...)` PostgreSQL RPC inside a single transaction with `pg_advisory_xact_lock` and `public.project_template_runs` unique key `(workspace_id, created_by, idempotency_key)` so double-clicks/retries never create duplicate projects.
  - Deleting a template sets `projects.source_template_id = NULL` (`ON DELETE SET NULL`) and never deletes previously created projects.
- **Visibility & RLS:** Strictly `private` (creator only — even owners/admins cannot view or steal), `workspace` (all workspace members can view; `owner`/`admin`/creator can edit/delete; `viewer` is read-only), and global built-in **system templates** (`is_system = true AND workspace_id IS NULL`, globally readable and strictly read-only for all client roles — duplicate to customize inside a workspace). `usage_count`, `source_template_id`, and system metadata columns are excluded from direct client grants.
- **Built-In System Templates (5 templates):**
  - Catalog in `src/features/templates/built-in-templates.ts` (pure relative day offsets, zero hardcoded dates, zero auto-assignments, curated subtasks, cycle-free finish-to-start dependencies, rich overview metadata).
  - Templates: `general-project-management` (5 phases / 42 core tasks / 5 milestones), `software-product-development` (6 / 56 / 6), `website-design-and-launch` (6 / 53 / 6), `digital-marketing-campaign` (6 / 48 / 6), `event-planning-and-management` (6 / 52 / 6).
  - Seeding & Pre-Migration Safety: Run `supabase/migrations/20270102000013_system_templates.sql` once per database (idempotent, version-aware `ON CONFLICT (slug) WHERE is_system = true DO UPDATE`; never overwrites user templates or resets `usage_count`; also ensures `private.try_parse_uuid(text)` exists). If `000013` has not yet been applied, the UI gracefully serves read-only catalog previews & workspace duplication while keeping existing custom templates working.
  - Project Creation Defaults: System templates default to **Shift Dates** anchored dynamically to the selected project start date (`startDate = start + startOffsetDays`, `dueDate = start + dueOffsetDays`, with optional weekend skipping), allow choosing a destination workspace when the user belongs to 2+ eligible workspaces, and leave task assignments empty by default.

---

## 2. Project Discussions (`src/features/discussions/`)

- **Routes:**
  - `/workspaces/[workspaceId]/projects/[projectId]/discussions` — Dashboard with discussion lists/categories (create/archive/restore), search, filters (`All`, `Pinned`, `Private`, `Unread`), sort, unread indicators, and New Discussion dialog.
  - `/workspaces/[workspaceId]/projects/[projectId]/discussions/[discussionId]` — Discussion detail view, pin/unpin, move list, edit, delete (confirmation), private participant ACL management (author only), chronological replies with edit/delete.
- **Separation from Task Comments:** Discussions live in `discussion_lists`, `discussions`, `discussion_members`, `discussion_replies`, and `discussion_reads`, strictly separate from `task_comments`.
- **XSS-Safe Formatting:** Rendered via `SafeFormattedText` using pure React elements (paragraphs, bold, italic, inline code, bullet lists, quotes, `http(s)` links with `rel="noopener noreferrer nofollow"`, `@mention` pills) — zero `dangerouslySetInnerHTML`.
- **Privacy & RLS:**
  - Non-recursive `SECURITY DEFINER` helpers (`private.{is_discussion_member,is_discussion_author,is_discussion_private,can_view_discussion}`).
  - Private discussions (`is_private = true`) are visible/editable/deletable only by their author and explicitly authorized `discussion_members`.
  - Private discussions are **never** written to workspace-wide `activity_events`.
  - Removing a member from `workspace_members` immediately clears their `discussion_members` and `discussion_reads`.
- **Mentions & Notifications:** Reuses existing `public.notifications` (extended CHECK constraint) via `public.notify_discussion_mentions(...)` RPC, which independently verifies workspace membership and private discussion ACL. Zero paid email providers used.
- **Attachments:** Deferred until upload/delete actions are added on top of the existing private `task-attachments` Storage bucket.

---

## 3. Project Calendar (`src/features/planning/`)

- **Routes:**
  - `/workspaces/[workspaceId]/projects/[projectId]/calendar` — Project Calendar with `Month`, `Week`, `Day`, and `Agenda` views, Prev/Next/Today navigation, timezone selector, and Add Event button.
  - `/workspaces/[workspaceId]/calendar` — Existing Workspace Calendar preserved untouched.
- **Data Sources (no duplicate tasks):**
  - `public.tasks` (`start_date`..`due_date` or `due_date`)
  - `public.milestones` (`due_date`, `status`)
  - `public.calendar_events` + `public.calendar_event_participants` (independent events)
- **Interactions:**
  - Click any date cell or Add Event to create events (all-day or timed with timezone, location, participants).
  - Item details modal reuses existing `TaskDetailSheet` for task edits and existing `updateMilestoneStatusAction` for milestone status toggles.
  - Drag-and-drop rescheduling on active projects with server-side RBAC/date validation, DST wall-clock preservation, and an immediate **Undo** banner.
- **Timezone & Date Safety:**
  - All-day items and `date`-only columns use `Date.UTC` arithmetic to prevent off-by-one shifts.
  - Timed events store `timestamptz` (`start_at < end_at`) plus `event_timezone` and project into the viewer's chosen IANA timezone via `Intl.DateTimeFormat`.
- **Future Global Calendar:** `listProjectCalendarBundle(workspaceId, projectId?)` accepts optional `projectId` so multi-project aggregation can be added later without redesigning queries.

---

## 4. Database Migrations

Sequential additive migrations (do not edit or reset existing migrations):

| Migration | Purpose |
| --- | --- |
| `20261231000009_project_templates_ext.sql` | `task_lists`, `tasks.{list_id,start_date}`, `projects.{color,enabled_modules,source_template_id}`, extended `project_templates`, `project_template_runs`, `create_project_from_template` RPC |
| `20261231000010_project_discussions.sql` | `discussion_lists`, `discussions`, `discussion_members`, `discussion_replies`, `discussion_reads`, extended `activity_events`/`notifications` CHECKs, privacy-safe triggers, `notify_discussion_mentions` RPC |
| `20261231000011_project_calendar_events.sql` | `profiles.timezone`, `calendar_events`, `calendar_event_participants`, workspace-validation & removal-cleanup triggers, RLS |
| `20270101000012_ensure_try_parse_uuid.sql` | Forward-only idempotent safeguard ensuring `private.try_parse_uuid(text)` exists on older DBs |
| `20270102000013_system_templates.sql` | Global read-only `is_system` columns/constraints/RLS on `project_templates`, RPC update for global system templates, `try_parse_uuid` safeguard, and idempotent version-aware seed for all 5 built-in templates |

---

## 5. Environment Variables

Only public client-safe values are required in `.env.local` (never commit `.env.local`, never put `SUPABASE_SERVICE_ROLE_KEY` in `NEXT_PUBLIC_*`):

- `NEXT_PUBLIC_SUPABASE_URL` — project origin URL (no `/rest/v1/` suffix)
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — publishable/anon key only
- `NEXT_PUBLIC_APP_URL` — `http://localhost:3000` locally, Vercel production origin in production

---

## 6. Local Development, Testing & Deployment Checklist

- **Runtime requirement:** **Node 22 LTS** (matches `.github/workflows/ci.yml`; Node `20.18.1` hits `ERR_REQUIRE_ESM` on `@tailwindcss/node` and lacks the `rolldown` native binding for `vitest@5`).
- **Commands:** `npm ci` → `npm run typecheck` → `npm run lint` → `npm test` → `npm run build` → `npm run dev`.
- **Pre-production verification checklist:**
  1. Confirm all 11 migrations (`000001`–`000011`) are applied in Supabase and all tables return `401` to unauthenticated `anon` requests.
  2. Run multi-account live RLS tests across two separate workspaces (plus `owner`/`admin`/`member`/`viewer` roles): private templates, private discussions, cross-project/cross-workspace reads & writes, double-click idempotent template creation, calendar event ownership & DST reschedule.
  3. Verify existing modules: Auth, Workspaces, Invites, Projects, Tasks, Kanban, Activity, Notifications, Reports/CSV Export.
  4. Verify Vercel environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL`) and Auth Redirect URLs in Supabase before promoting to production.
  5. Deploy preview first, smoke-test all three modules, then promote to production.
