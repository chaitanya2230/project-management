# TeamBoard — Authorization & RBAC Design

> **Status:** Phase 0 Draft — Pending User Approval  
> **Core Rule:** UI button hiding is UX only — **never security**. Every permission below is enforced **twice**: (1) server-side in Server Actions / queries, and (2) in PostgreSQL Row Level Security (RLS) + triggers.

---

## 1. Roles

| Role | Code Value | Description |
| --- | --- | --- |
| **Workspace Owner** | `owner` | Full control over workspace, members, invites, projects, tasks, and deletion. Every workspace must always have **at least 1 owner**. |
| **Workspace Admin** | `admin` | Manages day-to-day team & content: edits workspace details, manages `member`/`viewer` roles and invites, deletes any project/task. Cannot delete workspace, touch `owner` or peer `admin` roles, or create `admin`/`owner` invites. |
| **Workspace Member** | `member` | Standard contributor: creates projects and tasks, edits projects they created, edits any task in the workspace, deletes tasks they created. Cannot manage team/invites/workspace settings. |
| **Workspace Viewer** | `viewer` | Strictly **read-only** across workspace, projects, tasks, Overview, List, and Kanban. Can still edit their own personal `profile` and leave the workspace. |

*Locked MVP decision:* No `project_members` table yet — all workspace members (`owner`, `admin`, `member`, `viewer`) can **view** every project and task in their workspace.

---

## 2. Complete Permission Matrix

| Capability | Guest / Outsider | `viewer` | `member` | `admin` | `owner` |
| --- | :---: | :---: | :---: | :---: | :---: |
| Sign up / sign in / recover password | Yes | Yes | Yes | Yes | Yes |
| Read own profile | No | Yes | Yes | Yes | Yes |
| Edit own profile (`display_name`, `avatar_url`) | No | Yes | Yes | Yes | Yes |
| Read teammate profile (`display_name`, `avatar_url` — **no email**) | No | Same ws | Same ws | Same ws | Same ws |
| Create a new workspace (becomes `owner`) | No | Yes | Yes | Yes | Yes |
| View workspace & member list (names + roles only) | No | Yes | Yes | Yes | Yes |
| Rename / update workspace settings | No | No | No | Yes | Yes |
| Delete workspace | No | No | No | No | **Yes** |
| Transfer ownership to another member | No | No | No | No | **Yes** |
| Change member role *(never self)* | No | No | No | `member` ↔ `viewer` | Any except last owner |
| Remove another member | No | No | No | `member`/`viewer` only | Any except last owner |
| Leave workspace | No | Yes | Yes | Yes | Only if another owner exists |
| Create single-use 7-day invite link | No | No | No | `member`, `viewer` | `admin`, `member`, `viewer` *(never `owner`)* |
| List / revoke invites | No | No | No | `member`/`viewer` invites | All invites in ws |
| Accept a valid invite link | Redirect to auth | Yes (if not already member) | Yes (if not already member) | Yes (if not already member) | Yes (if not already member) |
| View all workspace projects & tasks | No | Yes | Yes | Yes | Yes |
| View Project Overview / Dashboard counts | No | Yes | Yes | Yes | Yes |
| Create project | No | No | Yes | Yes | Yes |
| Edit / archive / restore project | No | No | **Own created only** | Any in ws | Any in ws |
| Delete project | No | No | No | Yes | Yes |
| Create task (in active project) | No | No | Yes | Yes | Yes |
| Edit task / move Kanban / assign member | No | No | Yes | Yes | Yes |
| Delete task | No | No | **Own created only** | Any in ws | Any in ws |

---

## 3. Non-Negotiable Enforcement Rules

1. **Zero trusted client identifiers:**
   - `user_id` always comes from `auth.uid()` (DB) or `getUser()` (server).
   - `role` is always queried from `public.workspace_members` — never read from hidden form inputs, cookies, query params, or JWT custom claims that can go stale.
   - `created_by` is always set on the server to `user.id` and locked immutable on update.
2. **Preventing privilege escalation:**
   - Nobody can modify their own `workspace_members.role`.
   - Nobody can self-insert into `workspace_members` directly.
   - Invite links cannot carry `role = 'owner'`.
   - Admins cannot invite, promote to, demote, or remove `admin` or `owner`.
   - Last-owner protection runs inside a PostgreSQL trigger (`prevent_last_owner_loss`).
3. **Preventing cross-tenant data leakage:**
   - URL routes return the same `404 Not Found` whether a workspace/project ID doesn't exist or belongs to another workspace (prevents ID enumeration).
   - Composite FK `(project_id, workspace_id) → projects(id, workspace_id)` blocks cross-workspace task writes even if an attacker crafts raw API calls.
   - `assignee_id` membership trigger blocks assigning a task to someone outside the workspace.
4. **Centralized server guard helper (`src/lib/auth/permissions.ts`):**
   - Pure helper functions (`canEditProject`, `canDeleteTask`, `canManageRole`, `canCreateInviteForRole`) shared between Server Actions (authoritative check) and UI components (button visibility).

---

## 4. Unresolved Permission Decisions (Flagged for Phase 0 Approval)

1. **Archived projects:** Should `member`/`admin`/`owner` be blocked from creating or editing tasks inside an archived project until it is restored? *(Recommended default: **Yes**, read-only until restored.)*
2. **Deleting tasks:** Current locked default allows `member` to delete **only tasks they created** (`owner`/`admin` can delete any). Confirmed?
3. **Editing projects:** Current locked default allows `member` to edit/archive **only projects they created** (`owner`/`admin` can edit/archive any). Confirmed?
4. **Revoking invites created by an Owner:** Admins should only revoke `member`/`viewer` invites, leaving `admin` invites exclusively to `owner`. Confirmed?

---

## 5. Authorization Testing Matrix (Required Before Phase Exit Gates)

Every DB phase tests real actions under **6 identities**:
1. Anonymous (`anon`)
2. Outsider (signed-in user belonging only to Workspace B)
3. `viewer` in Workspace A
4. `member` in Workspace A (both creator and non-creator cases)
5. `admin` in Workspace A
6. `owner` in Workspace A

Test both **allowed actions succeed** AND **forbidden actions fail** directly against Supabase (not only by clicking UI buttons).
