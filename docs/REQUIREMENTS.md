# TeamBoard — Product Requirements Specification

> **Status:** Phase 0 Draft — Pending User Approval  
> **Working Name:** TeamBoard (temporary)  
> **Conflict Rule:** Earlier explicit user decisions take priority over template wording. Specifically: **Team Invitations (copyable link, single-use, 7-day expiry)** are kept **in MVP** (built right after Workspaces, before Projects & Tasks); **basic list filters** are kept **in MVP**; **`project_members`**, **activity feed**, **calendar**, and all other collaboration/planning/reporting/AI items remain **Post-MVP**. See [001-architecture-baseline.md](decisions/001-architecture-baseline.md) for the full conflict log.

---

## 1. Product Scope Summary

| Area | Priority | Phase | Notes |
| --- | --- | --- | --- |
| Registration, Login, Logout | MVP | Phase 2 | Supabase Auth email/password + `profiles` table |
| Password Recovery | MVP | Phase 2 | Forgot password + reset link flow |
| Workspace Creation & Management | MVP | Phase 3 | Atomic creation making creator `owner` |
| Workspace Members & Roles | MVP | Phase 3 | `owner`, `admin`, `member`, `viewer`; emails private |
| Team Invitations (Copyable Link) | MVP *(override)* | Phase 3 | Single-use, 7-day expiry, hashed token, built before projects |
| Projects CRUD & Archiving | MVP | Phase 4 | Visible to all workspace members (no `project_members`) |
| Project Overview & Progress | MVP | Phase 4/5 | Live counts by status/priority, overdue, upcoming due |
| Tasks CRUD & Assignment | MVP | Phase 5 | `todo`/`in_progress`/`done`, priority, due date, assignee |
| Task List View + Basic Filters | MVP *(override)* | Phase 5 | URL-synced filters: status, priority, assignee, due date |
| Kanban Board | MVP | Phase 5 | 3 columns + drag-and-drop + keyboard/menu fallback |
| Task Comments | Post-MVP | Phase 6 | Threaded or flat comments on tasks |
| Activity Feed | Post-MVP | Phase 6 | Workspace/project audit & history stream |
| In-App Notifications | Post-MVP | Phase 6 | Task assignment, mentions, due alerts |
| File Attachments | Post-MVP | Phase 6 | Private bucket, size/MIME limits, signed URLs |
| Per-Project Membership (`project_members`) | Post-MVP / Optional | Phase 6+ | Deferred; workspace-wide visibility for MVP |
| Calendar & Milestones | Post-MVP | Phase 7 | Month/week task calendar + project milestones |
| Subtasks & Task Dependencies | Post-MVP | Phase 7 | Parent/child tasks + blocked-by relationships |
| Time Tracking | Post-MVP | Phase 8 | Manual time logs + optional timer |
| Gantt / Timeline Charts | Post-MVP | Phase 8 | Dependency-aware timeline |
| Reports & Exports | Post-MVP | Phase 8 | CSV/JSON export, workload & completion charts |
| Project Templates | Post-MVP | Phase 8 | Reusable starter projects/tasks |
| Custom Statuses | Post-MVP | Phase 8 | Per-project configurable workflow columns |
| Global Search & Saved Views | Post-MVP | Phase 8 | Cross-project search + persisted filter presets |
| AI Project Assistance | Optional | Phase 10 | Human-in-the-loop proposals; never required for core app |

---

## 2. MVP Feature Specifications

### F1 — User Registration, Login & Logout
- **Priority:** MVP (Phase 2)
- **Purpose / User Problem:** Users need secure personal accounts to access private team workspaces without exposing credentials or building custom password storage.
- **User Stories:**
  - As a new user, I can register with my display name, email, and password so I can start using TeamBoard.
  - As a returning user, I can sign in and sign out cleanly across browser sessions.
  - As a user, I can update my own display name and avatar URL while keeping my email private from teammates.
- **Roles & Permissions:** Guest (register/login only); Authenticated user (logout, read/edit own profile; read teammate `display_name`/`avatar_url` within shared workspaces).
- **Main User Journey:** Visit `/signup` → enter display name, email, password → Supabase creates `auth.users` row → DB trigger creates `public.profiles` row → user lands on `/dashboard` (or workspace onboarding if no workspace yet, or pending `/invite/[token]` return URL).
- **Alternative / Error Scenarios:**
  - Duplicate email signup (show neutral message preventing account enumeration where possible).
  - Weak password (inline validation + server rejection).
  - Wrong email/password (generic `"Invalid email or password"` error).
  - Email confirmation pending (clear instruction banner; note free-tier Supabase rate limits).
  - Expired/revoked session cookie (redirect cleanly to `/login`).
  - Unsafe `?next=` redirect (reject external URLs; allow relative paths only).
- **Database Entities:** `auth.users` (Supabase managed), `public.profiles` (`id`, `display_name`, `avatar_url`, `created_at`, `updated_at` — **no `email`**).
- **Pages & Components:** `/login`, `/signup`, `/settings/profile`, `AuthCard`, `LoginForm`, `SignupForm`, `ProfileForm`.
- **Backend Operations:** Server Actions for `signUp`, `signIn`, `signOut`, `updateProfile`; `/auth/callback` route handler for PKCE code exchange; middleware/proxy session refresh using `supabase.auth.getUser()`.
- **Security Considerations:** Never use `getSession()` alone for authorization; enforce open-redirect validation on `next`; rate-limit auth endpoints via Supabase defaults; keep `profiles` RLS enabled from migration #1; never log passwords or tokens.
- **Dependencies:** Phase 1 repository foundation + Supabase dev project env vars.
- **Acceptance Criteria:**
  - **Given** a guest visits `/dashboard`, **when** the request runs on the server, **then** they are redirected to `/login` without seeing private data.
  - **Given** a valid new user registers, **when** the account is created, **then** a matching `public.profiles` row exists automatically with their `display_name` and without exposing their email publicly.
  - **Given** User A is signed in, **when** User A tries to read or update User B's profile outside a shared workspace, **then** PostgreSQL RLS denies the request.
  - **Given** a user submits `?next=https://evil.example`, **when** login succeeds, **then** the app ignores the external URL and redirects to `/dashboard`.

### F2 — Password Recovery
- **Priority:** MVP (Phase 2)
- **Purpose / User Problem:** Users locked out of their account need a safe self-service reset flow.
- **User Stories:**
  - As a user who forgot my password, I can request a reset link by email.
  - As a user arriving from a valid reset link, I can set a new password and sign in securely.
- **Roles & Permissions:** Guest (request reset link); user holding valid recovery session (update own password only).
- **Main User Journey:** `/forgot-password` → submit email → always show neutral confirmation message → click emailed recovery link → `/auth/callback` exchanges token → `/reset-password` → submit new password → redirect to `/login` or `/dashboard`.
- **Alternative / Error Scenarios:**
  - Unknown email (same neutral confirmation message to avoid revealing registered emails).
  - Expired or already-used recovery link (friendly message with link to request a new one).
  - Mismatched or weak new password (inline + server validation).
  - Free-tier Supabase email rate limit hit (graceful error telling user to wait and retry).
- **Database Entities:** `auth.users` (Supabase managed).
- **Pages & Components:** `/forgot-password`, `/reset-password`, `ForgotPasswordForm`, `ResetPasswordForm`.
- **Backend Operations:** `resetPasswordForEmail` with allow-listed `redirectTo`, `/auth/callback`, `updateUser({ password })`.
- **Security Considerations:** Allow-list redirect URLs in Supabase Auth settings; neutral messaging prevents user enumeration; never accept `user_id` from client; invalidate recovery flow after update.
- **Dependencies:** F1.
- **Acceptance Criteria:**
  - **Given** any email address is entered on `/forgot-password`, **when** submitted, **then** the UI shows the same neutral confirmation message whether or not the account exists.
  - **Given** a user follows a valid reset link, **when** they save a valid new password, **then** the old password stops working and the new password signs them in.
  - **Given** an expired/invalid reset link is opened, **when** the page loads, **then** the user sees a recovery-expired message and cannot change any password.

### F3 — Workspace Creation & Management
- **Priority:** MVP (Phase 3)
- **Purpose / User Problem:** Teams need isolated containers so projects, tasks, and members stay separated by organization or team.
- **User Stories:**
  - As a signed-in user, I can create a workspace and immediately become its Owner.
  - As a user in multiple workspaces, I can switch my active workspace.
  - As an Owner or Admin, I can rename/update workspace details.
  - As an Owner, I can permanently delete the workspace after explicit confirmation.
- **Roles & Permissions:** Any authenticated user can create a workspace. Read: all members. Update: `owner`, `admin`. Delete: `owner` only. Outsiders: zero access.
- **Main User Journey:** Empty state or switcher menu → "Create workspace" → enter name → server generates/validates slug → atomic RPC `create_workspace` inserts workspace + `owner` membership → redirect to `/workspaces/[workspaceId]/dashboard`.
- **Alternative / Error Scenarios:**
  - Blank or overly long workspace name (1–80 chars validation).
  - Slug collision (server appends short suffix and retries cleanly).
  - Non-owner tries to delete via direct API call (blocked by server check + RLS).
  - User tries to switch to a workspace ID they don't belong to via URL manipulation (404/access-denied state, zero data leaked).
- **Database Entities:** `public.workspaces`, `public.workspace_members`.
- **Pages & Components:** `/workspaces/new`, `/workspaces/[workspaceId]/settings`, `WorkspaceSwitcher`, `CreateWorkspaceDialog`, `WorkspaceSettingsForm`, `DeleteWorkspaceDialog`.
- **Backend Operations:** `createWorkspace` (calls `create_workspace` RPC), `updateWorkspace`, `deleteWorkspace`, `listUserWorkspaces`.
- **Security Considerations:** Never allow direct client `INSERT` into `workspaces` (prevents ownerless workspaces); never trust client-supplied `created_by` or `owner_id`; require typed confirmation for deletion; every child record scoped by `workspace_id`.
- **Dependencies:** F1, F2.
- **Acceptance Criteria:**
  - **Given** a signed-in user creates a workspace named `"Design Team"`, **when** the transaction succeeds, **then** the workspace exists and the user has `role = 'owner'` in `workspace_members`.
  - **Given** User B is not a member of Workspace A, **when** User B visits `/workspaces/<A-id>/settings` or queries `workspaces` directly, **then** zero rows are returned and access is denied.
  - **Given** an `admin` sends a delete request for the workspace, **when** the server and DB check permissions, **then** deletion is rejected.

### F4 — Workspace Member Management & Roles
- **Priority:** MVP (Phase 3)
- **Purpose / User Problem:** Workspaces need clear access levels so teams can collaborate safely while keeping read-only stakeholders from accidentally changing work.
- **User Stories:**
  - As a workspace member, I can view teammates' display names and roles (without seeing their private email addresses).
  - As an Owner, I can promote/demote any other member (including transferring ownership) and remove other members.
  - As an Admin, I can toggle `member` ↔ `viewer` and remove `member`/`viewer` accounts.
  - As any member (except the last Owner), I can leave the workspace.
- **Roles & Permissions:** See full RBAC matrix in [AUTHORIZATION_DESIGN.md](architecture/AUTHORIZATION_DESIGN.md).
- **Main User Journey:** Open `/workspaces/[workspaceId]/team` → view member directory → Owner/Admin opens role menu or remove action → confirmation modal → server validates hierarchy → DB RLS + triggers enforce rules → UI refreshes.
- **Alternative / Error Scenarios:**
  - User attempts to change their own role (blocked by UI, server, and RLS).
  - Admin tries to promote someone to `admin`/`owner` or remove an `admin`/`owner` (blocked).
  - Last Owner tries to leave or demote themselves (DB trigger rejects; UI explains ownership must be transferred first).
  - Removing a member who is assigned to tasks (tasks remain intact; trigger sets `assignee_id = NULL`).
- **Database Entities:** `public.workspace_members`, `public.profiles` (display name + avatar only).
- **Pages & Components:** `/workspaces/[workspaceId]/team`, `MemberTable`, `RoleSelect`, `RemoveMemberDialog`, `TransferOwnershipDialog`, `LeaveWorkspaceDialog`.
- **Backend Operations:** `listWorkspaceMembers`, `updateMemberRole`, `removeMember`, `leaveWorkspace`, `transferOwnership` (atomic RPC).
- **Security Considerations:** Explicit query selects `display_name, avatar_url` only (no email ever queried or returned); `private` helper functions prevent RLS recursion; role hierarchy enforced in **both** Server Actions and PostgreSQL RLS/triggers.
- **Dependencies:** F3.
- **Acceptance Criteria:**
  - **Given** a `member` views the Team page, **when** member data loads, **then** only `display_name`, `avatar_url`, and `role` are returned — never email addresses.
  - **Given** an `admin` tries to promote a `member` to `admin`, **when** the request reaches DB/RLS, **then** it is rejected.
  - **Given** the workspace has only one `owner`, **when** that owner tries to leave or demote themselves, **then** the database blocks the change.
  - **Given** a removed member had assigned tasks, **when** removal completes, **then** their `assignee_id` on those workspace tasks becomes `NULL` without deleting the tasks.

### F5 — Team Invitations by Copyable Link *(MVP override)*
- **Priority:** MVP — built right after workspaces, before projects & tasks (Phase 3)
- **Purpose / User Problem:** Teams need a $0, email-free way to bring teammates into a workspace with the right role and strong link safety.
- **User Stories:**
  - As an Owner or Admin, I can generate a copyable invite link for an allowed role that works once and expires after 7 days.
  - As an Owner or Admin, I can view active/used/revoked/expired invites and revoke any unused invite.
  - As an invited user (signed in or new), I can open the link, see the workspace name and role, and join with one click.
- **Roles & Permissions:**
  - `owner`: create/list/revoke invites for `admin`, `member`, `viewer` (never `owner`).
  - `admin`: create/list/revoke invites for `member`, `viewer` only.
  - `member`, `viewer`, outsiders, guests: cannot list/create/revoke invites.
- **Main User Journey:** Team page → "Create invite link" → pick role → server creates 32-byte random token, stores only SHA-256 `token_hash` with `max_uses = 1` and `expires_at = now() + 7 days` → UI displays full link once with copy button → invitee opens `/invite/[token]` → if signed out, redirects to login/signup returning to `/invite/[token]` → previews workspace name + role → clicks "Join workspace" → atomic locked RPC adds member and increments `use_count` to `1`.
- **Alternative / Error Scenarios:**
  - Already-used link (rejected: `"This invite has already been used"`).
  - Expired link (> 7 days) or revoked link (rejected cleanly).
  - Tampered/unknown token (generic invalid-invite message — no info leak).
  - User who is already a member opens the link (friendly `"You're already a member"` message; role is **not** changed and invite use is **not** burned).
  - User refreshes after creating the invite (raw token is not stored, so it cannot be shown again — user revokes and creates a new link).
  - Simultaneous clicks on the same single-use link (`SELECT ... FOR UPDATE` row lock ensures exactly one succeeds).
- **Database Entities:** `public.workspace_invites`, `public.workspace_members`.
- **Pages & Components:** `/workspaces/[workspaceId]/team` (Invites tab/section), `/invite/[token]`, `CreateInviteDialog`, `CopyInviteLinkBanner`, `InvitesTable`, `AcceptInviteCard`.
- **Backend Operations:** `createWorkspaceInvite`, `listWorkspaceInvites`, `revokeWorkspaceInvite`, `previewInvite` (RPC), `acceptInvite` (atomic RPC).
- **Security Considerations:** Raw token never persisted in DB or logs; `Referrer-Policy: no-referrer` on `/invite/[token]`; `Cache-Control: no-store`; `anon` has zero direct access to `workspace_invites`; preview RPC reveals only workspace name, role, and validity status (never member counts/names); `owner` role disallowed on invites; validate return path is strictly relative `/invite/...`.
- **Dependencies:** F3, F4.
- **Acceptance Criteria:**
  - **Given** an `owner` creates a `member` invite, **when** stored in PostgreSQL, **then** only `token_hash` is persisted, `max_uses = 1`, and `expires_at` is 7 days from creation.
  - **Given** a new user accepts a valid single-use link, **when** a second user opens that same link, **then** the second attempt fails with zero membership change.
  - **Given** an `admin` submits a request to create an `admin` or `owner` invite, **when** validated by server and DB, **then** it is rejected.
  - **Given** an unauthenticated visitor queries `workspace_invites` via Supabase API, **when** RLS runs, **then** zero rows are returned.

### F6 — Projects CRUD & Archiving
- **Priority:** MVP (Phase 4)
- **Purpose / User Problem:** Teams need to group related tasks into clear projects and archive finished initiatives without deleting history.
- **User Stories:**
  - As a member, admin, or owner, I can create a project inside my workspace.
  - As any workspace member (including viewer), I can browse all active and archived projects in the workspace.
  - As an Owner/Admin (or the Member who created the project), I can edit, archive, or restore the project.
  - As an Owner or Admin, I can permanently delete a project (after confirmation explaining tasks will also be removed).
- **Roles & Permissions:** Read: all workspace members (no `project_members` table in MVP). Create: `owner`, `admin`, `member`. Edit/Archive/Restore: `owner`, `admin`, or `member` where `created_by = auth.uid()`. Delete: `owner`, `admin`. `viewer`: read-only.
- **Main User Journey:** `/workspaces/[workspaceId]/projects` → "New project" → enter name + optional description → saved with `status = 'active'` and `created_by = auth.uid()` → opens `/workspaces/[workspaceId]/projects/[projectId]` overview.
- **Alternative / Error Scenarios:**
  - Trying to edit/archive an archived project's tasks (decide behavior: allow read-only view on archived projects or warn before edits — **open question** documented in Section 4, default: allow viewing and restoring, block creating new tasks inside archived projects in server action).
  - Member tries to edit another member's project (blocked in UI, server, and RLS).
  - Cross-workspace `projectId` in URL (returns 404, zero data exposed).
- **Database Entities:** `public.projects` (`UNIQUE (id, workspace_id)`).
- **Pages & Components:** `/workspaces/[workspaceId]/projects`, `/workspaces/[workspaceId]/projects/[projectId]`, `ProjectCard`, `ProjectGrid`, `CreateProjectDialog`, `EditProjectDialog`, `ArchiveProjectButton`, `DeleteProjectDialog`.
- **Backend Operations:** `listProjects` (paginated, filter active/archived), `getProject`, `createProject`, `updateProject`, `archiveProject`, `restoreProject`, `deleteProject`.
- **Security Considerations:** Verify workspace membership server-side and via RLS; never allow changing `workspace_id` or `created_by` on update; validate length/content with Zod.
- **Dependencies:** F3, F4, F5.
- **Acceptance Criteria:**
  - **Given** a `member` creates Project X, **when** a `viewer` signs into the same workspace, **then** the `viewer` sees Project X and cannot edit, archive, or delete it.
  - **Given** Member A created Project X, **when** Member B tries to edit Project X, **then** the server and RLS deny the update.
  - **Given** User C is in Workspace 2, **when** User C requests Project X from Workspace 1, **then** zero data is returned.

### F7 — Project Overview & Progress Tracking
- **Priority:** MVP (Phase 4 shell + live task metrics wired in Phase 5)
- **Purpose / User Problem:** Teams need an immediate snapshot of project progress, bottlenecks, and upcoming due dates without exporting spreadsheets.
- **User Stories:**
  - As any workspace member, I can view a project's overview showing completion percentage, task counts by status (`todo`, `in_progress`, `done`), counts by priority, overdue task count, and upcoming due tasks.
  - As any workspace member, I can view the workspace dashboard summarizing active projects, my assigned tasks, and overdue items across the workspace.
- **Roles & Permissions:** Read-only for all workspace members (`owner`, `admin`, `member`, `viewer`).
- **Main User Journey:** Open `/workspaces/[workspaceId]/projects/[projectId]` (Overview tab) or `/workspaces/[workspaceId]/dashboard` → see accurate aggregated counts computed server-side from scoped PostgreSQL queries.
- **Alternative / Error Scenarios:**
  - Zero tasks in project (0% progress + friendly empty state with CTA for editors, simple note for viewers).
  - Tasks with no due date (counted in totals, excluded from overdue/upcoming).
- **Database Entities:** `public.projects`, `public.tasks`, `public.profiles`.
- **Pages & Components:** `/workspaces/[workspaceId]/dashboard`, `/workspaces/[workspaceId]/projects/[projectId]`, `ProgressSummaryBar`, `StatusBreakdownCard`, `PriorityBreakdownCard`, `UpcomingTasksList`, `RecentProjectsGrid`.
- **Backend Operations:** Server-side aggregate queries (`COUNT` grouped by status/priority, overdue filter, limit 5–10 upcoming tasks — avoiding unbounded row loading).
- **Security Considerations:** Aggregations run under the caller's Supabase SSR session (never service role), so RLS scopes every count strictly to the caller's workspace.
- **Dependencies:** F6, F8.
- **Acceptance Criteria:**
  - **Given** a project has 2 `todo`, 1 `in_progress`, and 1 `done` task, **when** the overview loads, **then** progress shows 25% done and exact counts match the database.
  - **Given** a `done` task has a past `due_date`, **when** overdue count is calculated, **then** it is **not** counted as overdue.

### F8 — Tasks CRUD, Assignment, Status, Priority & Due Dates
- **Priority:** MVP (Phase 5)
- **Purpose / User Problem:** Teams need one clear place to break projects into actionable items with owners, urgency, deadlines, and notes.
- **User Stories:**
  - As an `owner`, `admin`, or `member`, I can create tasks in an active project with title, description, assignee (any workspace member), status (`todo`/`in_progress`/`done`), priority (`low`/`medium`/`high`/`urgent`), and optional due date.
  - As an `owner`, `admin`, or `member`, I can edit any task in the workspace (change title, description, status, priority, assignee, due date).
  - As an `owner`/`admin`, or the `member` who created the task, I can delete the task.
  - As a `viewer`, I can inspect task details read-only.
- **Roles & Permissions:** Read: all workspace members. Create/Update: `owner`, `admin`, `member`. Delete: `owner`, `admin`, or `member` where `created_by = auth.uid()`. `viewer`: read-only.
- **Main User Journey:** Click "New task" on project page → fill details → server validates input + checks project belongs to workspace + assignee belongs to workspace → inserts task with end-of-column `position` → task appears consistently in List, Kanban, and Overview.
- **Alternative / Error Scenarios:**
  - Client sends `assignee_id` of someone outside the workspace (DB trigger rejects).
  - Client sends `project_id` belonging to another workspace (composite FK `(project_id, workspace_id)` rejects).
  - Client tries to mutate `workspace_id` or `created_by` on update (rejected by RLS/trigger).
  - Blank title or invalid status/priority enum (Zod + DB check constraint reject).
  - Trying to add/edit tasks while offline or request fails (clear error toast, form preserves user input).
- **Database Entities:** `public.tasks`, `public.projects`, `public.workspace_members`, `public.profiles`.
- **Pages & Components:** `/workspaces/[workspaceId]/projects/[projectId]` (List/Kanban tabs), `/workspaces/[workspaceId]/tasks` (cross-project "My & Workspace Tasks" view), `TaskFormDialog`, `TaskDetailDrawer`, `AssigneePicker`, `StatusSelect`, `PriorityBadge`, `DueDatePicker`.
- **Backend Operations:** `listTasks` (paginated + filtered), `getTask`, `createTask`, `updateTask`, `deleteTask`.
- **Security Considerations:** Never trust `workspace_id`, `created_by`, or role from browser; validate assignee membership on DB trigger too; sanitize/render descriptions as plain text (no `dangerouslySetInnerHTML`); prevent N+1 profile queries using join/batched select.
- **Dependencies:** F6.
- **Acceptance Criteria:**
  - **Given** an authorized user assigns a task to a teammate in the same workspace, **when** saved, **then** the task persists and displays that teammate's `display_name` (no email).
  - **Given** someone tampers with a request to link a task to another workspace's project, **when** PostgreSQL runs the insert/update, **then** the composite foreign key rejects it.
  - **Given** a `viewer` submits a task update directly to the server action or Supabase API, **when** authorization runs, **then** it is denied.
  - **Given** Member B tries to delete a task created by Member A, **when** authorization runs, **then** it is denied.

### F9 — Task List View with Basic Filters *(MVP override)*
- **Priority:** MVP (Phase 5)
- **Purpose / User Problem:** Teams with dozens of tasks need a scannable table and simple filters to quickly see what is blocked, urgent, overdue, or assigned to them.
- **User Stories:**
  - As any workspace member, I can view project tasks (and workspace tasks) in a structured table.
  - As any workspace member, I can filter by status, priority, assignee (including "Unassigned" and "Assigned to me"), and due date (`all`, `overdue`, `due_today`, `due_this_week`, `no_due_date`), plus basic title text search and simple sorting (`due_date`, `priority`, `updated_at`).
  - As any workspace member, I can reload or share a filtered URL and see the same view.
- **Roles & Permissions:** Read/filter: all workspace members. Inline quick edits (status/priority/assignee): `owner`, `admin`, `member` only (`viewer` sees static badges).
- **Main User Journey:** Open project → List tab → select filter dropdowns → URL query params update → server fetches paginated matching rows → click row to open Task Detail Drawer.
- **Alternative / Error Scenarios:**
  - Filters match zero rows ("No tasks match your filters" + "Clear filters" button).
  - Invalid query params in URL (ignored safely with Zod coercion/fallback to default).
  - Growing task counts (paginate e.g. 25 rows per page with Next/Previous controls).
- **Database Entities:** `public.tasks`, `public.profiles`.
- **Pages & Components:** `TaskListTable`, `TaskFilterBar`, `TaskPagination`, `TaskRowActions`.
- **Backend Operations:** `listTasks` with parameterized Supabase filters (never string-interpolated raw SQL).
- **Security Considerations:** Validate filter/sort parameters against strict allow-lists; RLS scopes every query to the active workspace; safe LIKE escaping for basic title search.
- **Dependencies:** F8.
- **Acceptance Criteria:**
  - **Given** filters `?status=todo&priority=high` are applied, **when** the page refreshes, **then** the same filtered subset loads from the database.
  - **Given** an invalid sort parameter `?sort=drop_table` is passed, **when** the server parses params, **then** it falls back safely to the default sort.

### F10 — Kanban Board
- **Priority:** MVP (Phase 5)
- **Purpose / User Problem:** Teams want a visual workflow board to move work across `To Do`, `In Progress`, and `Done` quickly.
- **User Stories:**
  - As an `owner`, `admin`, or `member`, I can drag tasks across columns (`todo`, `in_progress`, `done`) or reorder within a column, and see changes persist.
  - As a keyboard or mobile user, I can move tasks between statuses using an accessible menu without drag-and-drop.
  - As a `viewer`, I can inspect the board read-only with drag disabled.
- **Roles & Permissions:** Read: all workspace members. Move/reorder: `owner`, `admin`, `member`. `viewer`: read-only.
- **Main User Journey:** Open project → Board tab → drag card from `To Do` to `In Progress` → optimistic UI update → server computes safe fractional `position` and updates `(status, position)` → persists across refresh.
- **Alternative / Error Scenarios:**
  - Network/RLS failure during drop (revert card to original column/position and show error toast).
  - Empty column (clear drop-zone message).
  - Repeated reordering causing tight floating-point gaps (server-side rebalance helper resets column positions evenly in `1000, 2000, ...` when needed).
- **Database Entities:** `public.tasks` (`status`, `position`).
- **Pages & Components:** `KanbanBoard`, `KanbanColumn`, `KanbanCard`, `CardMoveMenu`.
- **Backend Operations:** `moveTask` (Server Action updating `status` + `position`, with workspace/role check and optional rebalance).
- **Security Considerations:** `moveTask` re-verifies session, workspace membership, and non-viewer role server-side; DB RLS blocks `viewer` and outsiders.
- **Dependencies:** F8.
- **Acceptance Criteria:**
  - **Given** a `member` drags a task from `todo` to `done`, **when** they refresh the page, **then** the task remains in `done` and Overview/List counts reflect the change immediately.
  - **Given** a server error rejects the move, **when** the response returns, **then** the card snaps back to its previous position with an error message.
  - **Given** a `viewer` views the board, **when** they attempt to drag or trigger `moveTask`, **then** drag is disabled in UI and the server/DB reject any manual request.

---

## 3. Future Modules (Post-MVP — Detailed Specifications)

Each module below is **excluded from MVP** and designed for later phases.

| Feature | Phase | Purpose & User Problem | Key Stories / Roles | Main Journey & Errors | DB Entities | Pages / Backend Ops / Security | Acceptance Criteria (Given/When/Then) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Task Comments** | 6 (Post-MVP) | Keep discussions attached to tasks instead of scattered chats. | `owner`/`admin`/`member` add/edit/delete own comments; `admin`/`owner` moderate; `viewer` reads. | Open task drawer → post comment; empty/long text rejected, deleted author shows "Former member". | `task_comments` | Inside Task Detail Drawer; Server Actions; RLS by `workspace_id` + author checks; plain-text/safe markdown rendering (no XSS). | **Given** Member A comments on Task 1, **when** another member refreshes, **then** it appears; **given** an outsider queries it, **then** RLS denies. |
| **Activity Feed** | 6 (Post-MVP) | Give teams transparency on what changed and when. | All workspace members view workspace/project events. | Feed tab shows chronological changes; pagination avoids unbounded reads; no sensitive tokens/emails logged. | `activity_events` | `/dashboard` & project feed panel; DB triggers/server writers (append-only, no client inserts). | **Given** a task changes status, **when** the event logs, **then** workspace members see it and outsiders cannot. |
| **In-App Notifications** | 6 (Post-MVP) | Alert teammates when assigned a task or mentioned. | Users read and mark-read only their own notifications. | Bell icon → dropdown list → click navigates to target task; mark all read. | `notifications` | Topbar bell popover; Server Actions; strict `user_id = auth.uid()` RLS (no client inserts). | **Given** User A is assigned a task by User B, **when** User A opens notifications, **then** only User A can see and mark it read. |
| **File Attachments** | 6 (Post-MVP) | Share specs, images, and PDFs securely inside tasks. | `owner`/`admin`/`member` upload/delete own; `admin`/`owner` delete any; `viewer` downloads. | Upload in task drawer → validate size (e.g., ≤5 MB) & allow-listed MIME → private Supabase Storage bucket → short-lived signed URL download. Reject blocked extensions & quota errors. | `task_attachments` + private Storage bucket | Drawer attachments section; signed URL endpoint verifying workspace membership; zero public buckets. | **Given** a user uploads an executable or oversized file, **when** validated, **then** rejected; **given** an outsider requests a signed URL, **then** denied. |
| **Per-Project Membership (`project_members`)** | 6+ (Optional) | Support private/restricted projects within a larger workspace. | Workspace `owner`/`admin` manage access; members only see assigned private projects. | Toggle project visibility (workspace-wide vs private) → assign members from `workspace_members` only. | `project_members` | Project Settings → Access; composite FK ensures project members belong to the same workspace; RLS updated carefully. | **Given** a project is restricted, **when** a non-assigned workspace `member` queries it, **then** zero rows return. |
| **Calendar & Milestones** | 7 (Post-MVP) | Spot deadlines and major delivery dates on a timeline. | All members read; editors update dates/milestones; `viewer` read-only. | `/workspaces/[id]/calendar` shows tasks by `due_date` + milestone markers; handle undated tasks cleanly. | `tasks` (`due_date`) + future `milestones` table | Calendar route + grid component; month-bounded date queries; RLS by `workspace_id`. | **Given** a task has `due_date` in the selected month, **when** Calendar loads, **then** it renders on that date for workspace members only. |
| **Subtasks & Dependencies** | 7 (Post-MVP) | Break large tasks down and model "blocked by" relationships. | Same as Tasks. | Add subtask or link blocker inside drawer; prevent circular dependency cycles. | `tasks.parent_task_id` + future `task_dependencies` | Drawer sub-sections; cycle-detection check on server/DB; workspace composite FK. | **Given** Task A depends on Task B, **when** someone tries to make Task B depend on Task A, **then** rejected. |
| **Time Tracking** | 8 (Post-MVP) | Record effort spent on tasks for capacity insight. | Editors log/edit own entries; `viewer` read-only. | Start/stop or manual entry on task; reject negative/zero durations. | Future `time_entries` | Task drawer panel + summary view; RLS scoped by `workspace_id` + `user_id`. | **Given** a member logs 90 min on a task, **when** saved, **then** totals update accurately for that workspace only. |
| **Gantt / Timeline** | 8 (Post-MVP) | Visualize task spans and dependencies across weeks. | All members read; editors adjust start/due dates. | Timeline route; handle tasks missing start/due dates gracefully. | `tasks.start_date`/`due_date` + `task_dependencies` | Timeline route; virtualized/bounded window query; RLS scoped by `workspace_id`. | **Given** tasks span a date range, **when** timeline renders, **then** bars match DB dates and update persist for editors only. |
| **Reports & Exports** | 8 (Post-MVP) | Export workspace data and track velocity/completion trends. | `owner`/`admin` (export policy configurable); read-only charts for members. | Reports page → pick date range → chart or CSV export (protect against CSV formula injection). | Read-only aggregates over `tasks`/`projects`/`time_entries` | `/reports`; streaming/bounded export; server check + RLS; escape leading `=+-@` cells. | **Given** a user exports CSV containing `=cmd()`, **when** generated, **then** the cell is neutralized and contains only their workspace's rows. |
| **Project Templates** | 8 (Post-MVP) | Reuse repeatable project structures without re-entering tasks. | `owner`/`admin`/`member` create from template. | Pick template → preview → create project + tasks in one transaction. | Future `project_templates`, `template_tasks` | Projects dialog; atomic RPC; workspace-scoped custom templates. | **Given** a template defines 5 tasks, **when** applied, **then** a new project with those 5 tasks is created atomically. |
| **Custom Statuses** | 8 (Post-MVP) | Let mature teams define columns beyond `todo`/`in_progress`/`done`. | `owner`/`admin` manage workflow columns. | Project settings → add/reorder/rename statuses; map tasks safely before deleting a status. | Future `project_statuses` | Replaces fixed check constraint via planned migration; dynamic Kanban columns. | **Given** a status still holds tasks, **when** admin tries to delete it, **then** app requires reassigning tasks first. |
| **Global Search & Saved Views** | 8 (Post-MVP) | Quickly jump across many projects and save recurring filters. | All members search/save personal views within their workspace. | Command bar or search page → Postgres FTS scoped by RLS; personal saved filter JSON validated by Zod. | FTS index + future `saved_views` | Search modal/page; bounded limit + pagination; RLS scoped to `workspace_id` + `user_id`. | **Given** User A searches a keyword in Workspace 2's private task, **when** results return, **then** zero Workspace 2 rows appear. |
| **Optional AI Assistance** | 10 (Optional) | Draft project plans, break down goals, summarize updates, flag schedule risks. | Opt-in per user/workspace; explicit human confirmation before creating/editing records. | User supplies goal/notes → server endpoint checks quota/auth/consent → returns draft suggestions → user approves/edits before write. Core app works identically if disabled. | Optional `ai_usage_logs` (no private prompts stored by default) | Server route only; API key strictly server-side; requires explicit user approval before any paid API. | **Given** AI is disabled or unconfigured, **when** users run all core workflows, **then** TeamBoard works normally with zero errors; **given** AI proposes tasks, **then** nothing is saved until the user clicks confirm. |

---

## 4. Open / Unresolved Decisions (Confirm at Phase 0 Exit Gate)

1. **Archived projects behavior:** Default proposal is read-only inside archived projects (members can view tasks and Owners/Admins/creators can restore, but cannot create/edit tasks until restored). Confirm or adjust.
2. **Duplicate confirmation of overriding decisions:** Confirm that **Team Invitations (single-use, 7-day copyable link)** and **basic list filters** stay in MVP, **`project_members`** stays deferred, and **Calendar** nav item stays hidden/post-MVP until Phase 7.
3. **Email verification setting on Supabase free tier:** Should signup require email confirmation immediately (safer against spam, subject to free-tier email rate limits), or keep it toggleable in dev? Default recommendation: keep email confirmation **enabled** and document dev rate limits.
4. **Member deletion of own account:** Outside MVP (manual/support-only for now), or add self-delete later? Default: defer account deletion UI until post-MVP.
5. **Commercial hosting terms:** Vercel Hobby is free for personal/non-commercial use only; confirm target hosting plan once ready for deployment (Phase 9).

---

## 5. Explicit MVP Non-Goals

- Copying Freedcamp's name, branding, layout details, proprietary assets, or copy.
- Paid services, billing, paid transactional email, paid AI APIs, or paid custom domains.
- Complex enterprise SSO/SAML, custom RBAC policy builders, or public REST APIs/webhooks.
- `project_members` private-project overrides.
- Realtime multiplayer presence/live cursors.
- Native iOS/Android apps.
