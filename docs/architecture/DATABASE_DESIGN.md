# TeamBoard — Database Design & RLS Strategy

> **Status:** Phase 0 Proposal — **Do NOT create or execute migrations yet.**  
> **Database Engine:** PostgreSQL (Supabase free hosted dev project)  
> **MVP Tables (6):** `profiles`, `workspaces`, `workspace_members`, `workspace_invites`, `projects`, `tasks`  
> **Post-MVP Deferred Tables (5):** `project_members`, `task_comments`, `task_attachments`, `activity_events`, `notifications`

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "auto-created on signup"
  PROFILES ||--o{ WORKSPACE_MEMBERS : "joins"
  WORKSPACES ||--o{ WORKSPACE_MEMBERS : "has members"
  WORKSPACES ||--o{ WORKSPACE_INVITES : "issues links"
  PROFILES ||--o{ WORKSPACE_INVITES : "creates"
  WORKSPACES ||--o{ PROJECTS : "contains"
  PROFILES ||--o{ PROJECTS : "creates"
  WORKSPACES ||--o{ TASKS : "tenant boundary"
  PROJECTS ||--o{ TASKS : "contains (composite FK)"
  PROFILES ||--o{ TASKS : "assigned / created"

  PROFILES {
    uuid id PK "FK -> auth.users.id"
    text display_name
    text avatar_url
    timestamptz created_at
    timestamptz updated_at
  }

  WORKSPACES {
    uuid id PK
    text name
    text slug UK
    uuid created_by FK
    timestamptz created_at
    timestamptz updated_at
  }

  WORKSPACE_MEMBERS {
    uuid workspace_id PK "FK -> workspaces.id"
    uuid user_id PK "FK -> profiles.id"
    text role "owner|admin|member|viewer"
    timestamptz joined_at
  }

  WORKSPACE_INVITES {
    uuid id PK
    uuid workspace_id FK
    text token_hash UK "SHA-256 only"
    text role "admin|member|viewer"
    uuid created_by FK
    timestamptz expires_at "+7 days"
    integer max_uses "default 1"
    integer use_count "default 0"
    timestamptz revoked_at
    timestamptz created_at
  }

  PROJECTS {
    uuid id PK
    uuid workspace_id FK "UNIQUE(id, workspace_id)"
    text name
    text description
    text status "active|archived"
    uuid created_by FK
    timestamptz created_at
    timestamptz updated_at
  }

  TASKS {
    uuid id PK
    uuid workspace_id FK
    uuid project_id FK "composite FK -> projects"
    text title
    text description
    text status "todo|in_progress|done"
    text priority "low|medium|high|urgent"
    double_precision position
    uuid assignee_id FK
    date due_date
    uuid created_by FK
    timestamptz created_at
    timestamptz updated_at
  }
```

---

## 2. Tenant Isolation & Anti-Recursion Architecture

1. **Explicit workspace boundary:** Every tenant-owned table (`workspace_members`, `workspace_invites`, `projects`, `tasks`, and all post-MVP collaboration tables) carries `workspace_id NOT NULL` referencing `public.workspaces(id) ON DELETE CASCADE`.
2. **Composite integrity on child records:** `projects` defines `UNIQUE (id, workspace_id)`. `tasks` uses `FOREIGN KEY (project_id, workspace_id) REFERENCES public.projects(id, workspace_id) ON DELETE CASCADE`, making it **mathematically impossible** for a task to reference a project in a different workspace.
3. **`private` schema helper functions (prevents infinite RLS recursion):**
   - `private.is_workspace_member(ws_id uuid) RETURNS boolean`
   - `private.get_workspace_role(ws_id uuid) RETURNS text`
   - `private.has_workspace_role(ws_id uuid, allowed_roles text[]) RETURNS boolean`
   - `private.shares_workspace_with(target_user_id uuid) RETURNS boolean`
   - **Security properties of every helper:**
     - Placed in non-exposed `private` schema (not reachable via PostgREST API).
     - `SECURITY DEFINER`, `STABLE`, `SET search_path = ''`.
     - Reads `auth.uid()` inside — **never accepts a caller-supplied `user_id`**.
     - `REVOKE EXECUTE ... FROM PUBLIC, anon;` and `GRANT EXECUTE ... TO authenticated;`.
4. **No `anon` access:** Every MVP table runs:
   - `ALTER TABLE public.<table> ENABLE ROW LEVEL SECURITY;`
   - `REVOKE ALL ON public.<table> FROM PUBLIC, anon;`
   - Minimal explicit grants (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) to `authenticated` matching the policy matrix below.
5. **Immutable ownership columns (BEFORE UPDATE trigger):** Prevent any `UPDATE` from modifying `profiles.id`, `profiles.created_at`, `workspaces.created_by`, `projects.workspace_id`, `projects.created_by`, `tasks.workspace_id`, or `tasks.created_by`.
6. **Automatic `updated_at` trigger:** Shared trigger `private.set_updated_at()` updates `updated_at = now()` on every update.
7. **Privacy guarantee:** `public.profiles` **intentionally omits `email`**. Emails stay exclusively in `auth.users` (Supabase managed).

---

## 3. MVP Table Specifications

### 3.1 `public.profiles` *(Created in Phase 2 — Authentication)*

| Column | Type | Key / Constraints | Default | Nullable | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK, FK → `auth.users(id)` `ON DELETE CASCADE` | — | No | Matches auth user ID |
| `display_name` | `text` | `CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 80)` | — | No | Falls back to email prefix on trigger if omitted |
| `avatar_url` | `text` | `CHECK (avatar_url IS NULL OR avatar_url ~ '^https://')` | `NULL` | Yes | HTTPS URL only |
| `created_at` | `timestamptz` | — | `now()` | No | Immutable |
| `updated_at` | `timestamptz` | Auto-updated trigger | `now()` | No | — |

- **Indexes:** PK on `id`.
- **Triggers:** `on_auth_user_created` (`AFTER INSERT ON auth.users`, `SECURITY DEFINER`, `SET search_path = ''`) inserts into `public.profiles`.
- **Deletion:** Cascades when `auth.users` row is deleted; direct client `DELETE` denied.

### 3.2 `public.workspaces` *(Created in Phase 3)*

| Column | Type | Key / Constraints | Default | Nullable | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | `gen_random_uuid()` | No | — |
| `name` | `text` | `CHECK (char_length(btrim(name)) BETWEEN 1 AND 80)` | — | No | — |
| `slug` | `text` | `UNIQUE`, `CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$')` | — | No | URL-safe lowercase slug |
| `created_by` | `uuid` | FK → `public.profiles(id)` `ON DELETE SET NULL` | — | Yes | Audit only; ownership lives in `workspace_members` |
| `created_at` | `timestamptz` | — | `now()` | No | Immutable |
| `updated_at` | `timestamptz` | Auto-updated trigger | `now()` | No | — |

- **Indexes:** PK on `id`, unique index on `slug`.
- **Creation rule:** Direct client `INSERT` **denied**. Created solely through atomic `SECURITY DEFINER` RPC `public.create_workspace(p_name text, p_slug text)` which inserts the workspace **and** adds `(new_ws_id, auth.uid(), 'owner')` to `workspace_members` in one transaction.
- **Deletion:** `ON DELETE CASCADE` removes `workspace_members`, `workspace_invites`, `projects`, and `tasks`.

### 3.3 `public.workspace_members` *(Created in Phase 3)*

| Column | Type | Key / Constraints | Default | Nullable | Notes |
| --- | --- | --- | --- | --- | --- |
| `workspace_id` | `uuid` | PK (composite), FK → `public.workspaces(id)` `ON DELETE CASCADE` | — | No | Tenant boundary |
| `user_id` | `uuid` | PK (composite), FK → `public.profiles(id)` `ON DELETE CASCADE` | — | No | — |
| `role` | `text` | `CHECK (role IN ('owner', 'admin', 'member', 'viewer'))` | — | No | Single source of truth for RBAC |
| `joined_at` | `timestamptz` | — | `now()` | No | — |

- **Indexes:** Composite PK `(workspace_id, user_id)`, plus `idx_workspace_members_user_id (user_id)` for fast "my workspaces" lookup.
- **Triggers:**
  1. `prevent_last_owner_loss`: `BEFORE UPDATE OR DELETE` ensures every existing workspace retains at least one `owner` (allows cascade when the workspace itself is deleted).
  2. `clear_removed_member_assignments`: `AFTER DELETE` sets `tasks.assignee_id = NULL` where `workspace_id = OLD.workspace_id AND assignee_id = OLD.user_id`.
- **Atomic RPC:** `public.transfer_workspace_ownership(p_workspace_id uuid, p_new_owner_id uuid)` verifies caller is current `owner` and target is an existing member, promotes target to `owner`, and demotes caller to `admin` in one transaction.

### 3.4 `public.workspace_invites` *(Created in Phase 3 — right after workspaces)*

| Column | Type | Key / Constraints | Default | Nullable | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | `gen_random_uuid()` | No | — |
| `workspace_id` | `uuid` | FK → `public.workspaces(id)` `ON DELETE CASCADE` | — | No | — |
| `token_hash` | `text` | `UNIQUE`, `CHECK (char_length(token_hash) = 64)` | — | No | Lowercase hex SHA-256 of 32-byte random token |
| `role` | `text` | `CHECK (role IN ('admin', 'member', 'viewer'))` | `'member'` | No | **`owner` forbidden** |
| `created_by` | `uuid` | FK → `public.profiles(id)` `ON DELETE SET NULL` | — | Yes | — |
| `expires_at` | `timestamptz` | `CHECK (expires_at > created_at AND expires_at <= created_at + interval '7 days')` | `now() + interval '7 days'` | No | Locked 7-day max lifetime |
| `max_uses` | `integer` | `CHECK (max_uses = 1)` | `1` | No | Locked single-use per user decision |
| `use_count` | `integer` | `CHECK (use_count >= 0 AND use_count <= max_uses)` | `0` | No | Atomic increment |
| `revoked_at` | `timestamptz` | — | `NULL` | Yes | Soft revoke audit trail |
| `created_at` | `timestamptz` | — | `now()` | No | — |

- **Indexes:** Unique index on `token_hash`, `idx_workspace_invites_workspace_created (workspace_id, created_at DESC)`.
- **Safe column exposure:** App queries explicitly select `(id, workspace_id, role, created_by, expires_at, max_uses, use_count, revoked_at, created_at)` — never returning `token_hash` to browser payloads.
- **Atomic RPCs (`SECURITY DEFINER`, `SET search_path = ''`, granted to `authenticated`):**
  - `preview_workspace_invite(p_token_hash text)` → returns `{ status: 'valid'|'invalid'|'expired'|'used'|'revoked'|'already_member', workspace_name, role }` (never member names/emails/counts).
  - `accept_workspace_invite(p_token_hash text)` → locks row `FOR UPDATE`, verifies `auth.uid() IS NOT NULL`, not revoked, `expires_at > now()`, `use_count < max_uses`, checks not already a member (returns `'already_member'` without consuming link), inserts `workspace_members` row with invite's `role`, increments `use_count = use_count + 1`.

### 3.5 `public.projects` *(Created in Phase 4 — no `project_members` table in MVP)*

| Column | Type | Key / Constraints | Default | Nullable | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | `gen_random_uuid()` | No | — |
| `workspace_id` | `uuid` | FK → `public.workspaces(id)` `ON DELETE CASCADE` | — | No | Tenant boundary |
| `name` | `text` | `CHECK (char_length(btrim(name)) BETWEEN 1 AND 100)` | — | No | — |
| `description` | `text` | `CHECK (description IS NULL OR char_length(description) <= 2000)` | `NULL` | Yes | Plain text |
| `status` | `text` | `CHECK (status IN ('active', 'archived'))` | `'active'` | No | — |
| `created_by` | `uuid` | FK → `public.profiles(id)` `ON DELETE SET NULL` | — | Yes | Determines member edit rights |
| `created_at` | `timestamptz` | — | `now()` | No | Immutable |
| `updated_at` | `timestamptz` | Auto-updated trigger | `now()` | No | — |

- **Constraints:** `UNIQUE (id, workspace_id)` (supports composite FK from `tasks`).
- **Indexes:** `idx_projects_workspace_status_updated (workspace_id, status, updated_at DESC)`, `idx_projects_created_by (workspace_id, created_by)`.
- **Deletion:** `ON DELETE CASCADE` removes child `tasks`.

### 3.6 `public.tasks` *(Created in Phase 5)*

| Column | Type | Key / Constraints | Default | Nullable | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | `gen_random_uuid()` | No | — |
| `workspace_id` | `uuid` | FK → `public.workspaces(id)` `ON DELETE CASCADE` | — | No | Tenant boundary |
| `project_id` | `uuid` | Composite FK `(project_id, workspace_id)` → `projects(id, workspace_id)` `ON DELETE CASCADE` | — | No | Prevents cross-workspace link |
| `title` | `text` | `CHECK (char_length(btrim(title)) BETWEEN 1 AND 200)` | — | No | — |
| `description` | `text` | `CHECK (description IS NULL OR char_length(description) <= 5000)` | `NULL` | Yes | Plain text (no raw HTML) |
| `status` | `text` | `CHECK (status IN ('todo', 'in_progress', 'done'))` | `'todo'` | No | Locked 3 statuses |
| `priority` | `text` | `CHECK (priority IN ('low', 'medium', 'high', 'urgent'))` | `'medium'` | No | — |
| `position` | `double precision` | `CHECK (position >= 0 AND position < 1e15)` | `1000` | No | Kanban order within status column |
| `assignee_id` | `uuid` | FK → `public.profiles(id)` `ON DELETE SET NULL` | `NULL` | Yes | Trigger verifies workspace membership |
| `due_date` | `date` | — | `NULL` | Yes | Calendar date |
| `created_by` | `uuid` | FK → `public.profiles(id)` `ON DELETE SET NULL` | — | Yes | Determines member delete rights |
| `created_at` | `timestamptz` | — | `now()` | No | Immutable |
| `updated_at` | `timestamptz` | Auto-updated trigger | `now()` | No | — |

- **Indexes:**
  - `idx_tasks_project_status_position (project_id, status, position)` (Kanban board)
  - `idx_tasks_workspace_status_due (workspace_id, status, due_date)` (Dashboard / overdue / cross-project list)
  - `idx_tasks_workspace_assignee (workspace_id, assignee_id)` ("Assigned to me" / teammate filter)
  - `idx_tasks_project_priority (project_id, priority)` (List filter)
- **Trigger:** `validate_task_assignee_membership` (`BEFORE INSERT OR UPDATE OF assignee_id, workspace_id`) rejects non-null `assignee_id` if `(NEW.workspace_id, NEW.assignee_id)` does not exist in `public.workspace_members`.

---

## 4. Post-MVP Deferred Tables (Designed Now, **NOT Created in MVP**)

All carry `workspace_id` for strict tenancy and composite FKs where nested.

1. **`public.project_members` *(Phase 6+ optional — NOT created in MVP)***
   - Columns: `workspace_id uuid NOT NULL`, `project_id uuid NOT NULL`, `user_id uuid NOT NULL`, `project_role text CHECK (project_role IN ('lead', 'editor', 'viewer'))`, `added_at timestamptz DEFAULT now()`.
   - PK: `(project_id, user_id)`.
   - Composite FKs: `(project_id, workspace_id) → projects(id, workspace_id) ON DELETE CASCADE` AND `(workspace_id, user_id) → workspace_members(workspace_id, user_id) ON DELETE CASCADE`.
   - **How it relates to workspace membership:** A user can **never** be a project member without first being a member of that project's workspace. Removing them from the workspace cascades and revokes project access automatically. Adding `projects.visibility` (`'workspace' | 'private'`) later lets private projects tighten `SELECT` without breaking existing workspace-wide projects.
2. **`public.task_comments` *(Phase 6)***
   - Columns: `id uuid PK`, `workspace_id uuid`, `task_id uuid` (composite FK → `tasks(id, workspace_id)` cascade), `author_id uuid` (FK → `profiles.id` set null), `body text CHECK (1..4000)`, `created_at`, `updated_at`.
3. **`public.task_attachments` *(Phase 6)***
   - Columns: `id uuid PK`, `workspace_id uuid`, `task_id uuid` (composite FK cascade), `storage_path text UNIQUE`, `file_name text`, `mime_type text` (allow-list), `size_bytes bigint CHECK (1..5242880)` (5 MB initial cap), `uploaded_by uuid` (set null), `created_at`.
   - Backed by a **private** Supabase Storage bucket with path `<workspace_id>/<task_id>/<uuid>-<safe-filename>` and short-lived signed URLs.
4. **`public.activity_events` *(Phase 6)***
   - Columns: `id uuid PK`, `workspace_id uuid` (FK cascade), `project_id uuid` (nullable), `actor_id uuid` (set null), `entity_type text`, `entity_id uuid`, `action text`, `metadata jsonb` (no tokens/emails/secrets), `created_at`.
   - Append-only: written by server/DB triggers only; zero client `INSERT`/`UPDATE`/`DELETE`.
5. **`public.notifications` *(Phase 6)***
   - Columns: `id uuid PK`, `workspace_id uuid` (FK cascade), `user_id uuid` (FK → `profiles.id` cascade), `type text`, `payload jsonb`, `read_at timestamptz`, `created_at`.
   - Strict `user_id = auth.uid()` read & `UPDATE (read_at)` only.

*(Note: add `UNIQUE (id, workspace_id)` to `tasks` when Phase 6 introduces `task_comments`/`task_attachments`.)*

---

## 5. RLS Policy Matrix (MVP + Post-MVP)

Every table below denies **all `anon` / unauthenticated** access.

| Table | `SELECT` | `INSERT` | `UPDATE` | `DELETE` |
| --- | --- | --- | --- | --- |
| **`profiles`** *(MVP, Ph 2)* | `id = auth.uid()` OR `private.shares_workspace_with(id)` | Denied (signup trigger only) | `id = auth.uid()` (immutable `id`, `created_at`) | Denied (cascade only) |
| **`workspaces`** *(MVP, Ph 3)* | `private.is_workspace_member(id)` | Denied (`create_workspace` RPC only) | `has_workspace_role(id, ['owner','admin'])` | `has_workspace_role(id, ['owner'])` |
| **`workspace_members`** *(MVP, Ph 3)* | `private.is_workspace_member(workspace_id)` | Denied (RPCs only: `create_workspace`, `accept_workspace_invite`) | Never self; `owner` updates others (not last owner); `admin` updates only `member`↔`viewer` rows to `member`/`viewer` | Self (except last owner); `owner` deletes others; `admin` deletes `member`/`viewer` only |
| **`workspace_invites`** *(MVP, Ph 3)* | `has_workspace_role(workspace_id, ['owner','admin'])` | `created_by = auth.uid()` AND (`owner` creates `admin`/`member`/`viewer`; `admin` creates `member`/`viewer` only) | Revoke only (`revoked_at` set): `owner` any; `admin` `member`/`viewer` invites only | Denied (soft revoke only) |
| **`projects`** *(MVP, Ph 4)* | `private.is_workspace_member(workspace_id)` | `has_workspace_role(workspace_id, ['owner','admin','member'])` AND `created_by = auth.uid()` | `owner`/`admin` any in ws; `member` only where `created_by = auth.uid()` (immutable `workspace_id`, `created_by`) | `has_workspace_role(workspace_id, ['owner','admin'])` |
| **`tasks`** *(MVP, Ph 5)* | `private.is_workspace_member(workspace_id)` | `has_workspace_role(workspace_id, ['owner','admin','member'])` AND `created_by = auth.uid()` | `has_workspace_role(workspace_id, ['owner','admin','member'])` (immutable `workspace_id`, `created_by`; trigger validates `assignee_id`) | `owner`/`admin` any in ws; `member` only where `created_by = auth.uid()` |
| *`project_members`* *(Deferred)* | Workspace members (or self + owner/admin for private projects) | Workspace `owner`/`admin` | Workspace `owner`/`admin` | Workspace `owner`/`admin` |
| *`task_comments`* *(Deferred)* | `is_workspace_member(workspace_id)` | `owner`/`admin`/`member` + `author_id = auth.uid()` | `author_id = auth.uid()` | `author_id = auth.uid()` OR `owner`/`admin` |
| *`task_attachments`* *(Deferred)* | `is_workspace_member(workspace_id)` | `owner`/`admin`/`member` + `uploaded_by = auth.uid()` | Denied | `uploaded_by = auth.uid()` OR `owner`/`admin` |
| *`activity_events`* *(Deferred)* | `is_workspace_member(workspace_id)` | Denied (server/trigger only) | Denied | Denied |
| *`notifications`* *(Deferred)* | `user_id = auth.uid()` | Denied (server/trigger only) | `user_id = auth.uid()` (`read_at` only) | `user_id = auth.uid()` |

---

## 6. Backup & Safe Migration Policy

- Since Phase 1–5 use **one free hosted Supabase dev project**, **never** run `supabase db reset` or destructive drops without explicit approval.
- Export periodic schema + data snapshots (`pg_dump` or Supabase dashboard export) before major schema changes.
- Verify migrations and RLS with dedicated temporary test accounts/workspaces and clean up **only** those test rows afterward.
