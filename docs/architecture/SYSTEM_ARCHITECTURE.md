# TeamBoard — System Architecture

> **Status:** Phase 0 Draft — Pending User Approval  
> **Baseline Stack:** Next.js (App Router) · React · TypeScript · Tailwind CSS · shadcn/ui · Supabase (Auth + PostgreSQL, `@supabase/supabase-js`, `@supabase/ssr`) · `npm` · Git + GitHub · Eligible free-tier hosting

---

## 1. System Architecture Diagram

```mermaid
flowchart LR
  User["Browser (React Client UI)"]
  Host["Next.js App Router (Server Components, Server Actions, Route Handlers)"]
  Proxy["Next.js Session Refresh Proxy / Middleware"]
  Auth["Supabase Auth (Email/Password + Recovery)"]
  DB["Supabase PostgreSQL (RLS + private helpers + RPCs)"]
  Storage["Supabase Storage (Post-MVP Private Bucket)"]
  AI["Optional AI Endpoint (Phase 10, Disabled by Default)"]

  User -->|"HTTPS Request"| Proxy
  Proxy -->|"Refresh cookies + getUser()"| Auth
  Proxy --> Host
  Host -->|"Server SSR Client (anon key + user JWT)"| Auth
  Host -->|"Authorized Queries (RLS enforced)"| DB
  Host -.->|"Post-MVP Signed URLs"| Storage
  Host -.->|"Post-MVP Opt-In"| AI
  User -->|"Client UI Interactions (no service role)"| Host
```

**Core principle:** One backend (`Supabase`), zero extra ORMs (no Prisma), zero custom auth crypto, zero browser-trusted roles or IDs. Every read and write flows through verified sessions **and** PostgreSQL Row Level Security.

---

## 2. Frontend Architecture

- **Server Components by default** for initial page data loading, layouts, redirects, and overview counts — keeps bundles small and secrets off the client.
- **Client Components (`"use client"`)** strictly where interactivity is needed: forms, dialogs, filter controls, Workspace Switcher, Theme Toggle, Kanban drag-and-drop, and Task Detail Drawer.
- **Design system:** Tailwind CSS v4 CSS-variable tokens + shadcn/ui primitives (installed incrementally per phase).
- **State management:** Keep state local + URL search params for filters/tabs/pagination + Next.js `revalidatePath` after Server Actions. Avoid adding heavy global state stores (Redux/Zustand) unless a concrete need arises.

---

## 3. Backend Architecture

- **Data access layer (`src/features/<module>/queries.ts` & `mutations.ts`):** All Supabase queries live outside React UI components.
- **Server Actions (`src/features/<module>/actions.ts`):** Standard mutation boundary returning typed `ActionResult<T>`. Every action executes:
  1. Verify session via `supabase.auth.getUser()`.
  2. Validate inputs with Zod schemas.
  3. Verify workspace membership and role server-side.
  4. Execute Supabase query or atomic `SECURITY DEFINER` RPC under the user's JWT (so RLS acts as defense-in-depth).
  5. Revalidate affected route paths and return a clean, leak-free result.
- **Route Handlers (`src/app/.../route.ts`):** Used only when HTTP semantics are required: `/auth/callback` (PKCE code exchange), invite headers/downloads, and future signed-URL endpoints.
- **No service-role key in runtime:** Normal user operations always use the user's authenticated SSR Supabase client (`NEXT_PUBLIC_SUPABASE_ANON_KEY` + session cookie).

---

## 4. Application Route Structure

```text
src/app/
  layout.tsx                          # Root layout, fonts, theme provider, metadata
  globals.css                         # Tailwind v4 + light/dark design tokens
  page.tsx                            # Minimal TeamBoard landing / redirect to dashboard
  (auth)/
    login/page.tsx                    # Sign in
    signup/page.tsx                   # Sign up
    forgot-password/page.tsx          # Request password reset email
    reset-password/page.tsx           # Set new password from valid recovery session
  auth/
    callback/route.ts                 # PKCE exchange handler (validates relative next path)
  invite/
    [token]/page.tsx                  # Copyable invite preview & accept (no-referrer, no-store)
  workspaces/
    new/page.tsx                      # Create first or additional workspace
    [workspaceId]/
      layout.tsx                      # Verifies workspace membership; renders AppShell
      error.tsx                       # Scoped error boundary
      not-found.tsx                   # Safe 404 (same response for missing vs unauthorized)
      dashboard/page.tsx              # Workspace overview, my tasks, active projects
      projects/
        page.tsx                      # Active / archived projects grid
        [projectId]/page.tsx          # Tabs: Overview | List | Board
      tasks/page.tsx                  # Cross-project task list with basic filters
      team/page.tsx                   # Member directory (no emails) + Copyable Invites
      settings/page.tsx               # Workspace settings, profile link, danger zone
      # calendar/page.tsx             # POST-MVP (Phase 7) — omitted in MVP
  settings/
    profile/page.tsx                  # Personal profile (display_name, avatar_url)
```

---

## 5. Feature / Module Structure

```text
src/
  app/                # App Router pages, layouts, route handlers (thin glue only)
  components/
    ui/               # shadcn/ui primitives
    shared/           # AppShell, Sidebar, Topbar, StatusBadge, EmptyState, etc.
  features/
    auth/             # schemas.ts, actions.ts, components/
    workspaces/       # queries.ts, actions.ts, schemas.ts, components/
    team/             # queries.ts, actions.ts, schemas.ts, components/
    invites/          # tokens.ts (SHA-256), queries.ts, actions.ts, components/
    projects/         # queries.ts, actions.ts, schemas.ts, components/
    tasks/            # queries.ts, actions.ts, schemas.ts, filters.ts, position.ts, components/
  lib/
    supabase/         # client.ts (browser), server.ts (RSC/Actions), proxy.ts (session refresh)
    auth/             # safe-redirect.ts, permissions.ts
    constants.ts      # APP_NAME, WORKSPACE_ROLES, TASK_STATUSES, TASK_PRIORITIES, INVITE_RULES
    utils.ts          # cn() and tiny pure helpers
  types/
    database.ts       # Generated/maintained Supabase schema types
    domain.ts         # Shared DTOs & ActionResult<T>
supabase/
  migrations/         # Single-author forward SQL migrations
  seed.sql            # Comment-only / safe local fallback seed script
```

---

## 6. Server vs. Client Responsibility Boundaries

| Responsibility | Server (RSC / Actions / Route Handlers) | Client (Browser) |
| --- | --- | --- |
| Auth session verification | **Authoritative** (`supabase.auth.getUser()`) | Display only |
| Role & permission enforcement | **Authoritative** (Server + DB RLS) | Hide/disable buttons for UX only |
| Input validation | **Authoritative** (Zod + DB constraints) | Immediate UX feedback |
| Invite token generation & hashing | **Authoritative** (`crypto.randomBytes` + SHA-256) | Copy button & display once |
| Task position rebalance | **Authoritative** (Server + DB) | Optimistic drag preview + rollback |
| Private keys / env vars | Server-only secrets (never exported) | Only `NEXT_PUBLIC_*` safe values |
| Filter/tab/theme UI state | Reads URL `searchParams` for data queries | Updates URL params & `localStorage` theme |

---

## 7. Core Request & User Flows

### 7.1 Authentication Flow
Detailed diagrams and rules live in [AUTHENTICATION_DESIGN.md](AUTHENTICATION_DESIGN.md).

### 7.2 Workspace Selection Flow

```mermaid
flowchart TD
  Start["Authenticated user opens /dashboard or /"] --> Fetch["Server queries workspace_members for auth.uid()"]
  Fetch --> HasWS{"Has >= 1 workspace?"}
  HasWS -->|"No"| Onboarding["Redirect to /workspaces/new"]
  HasWS -->|"Yes"| Route["Redirect to /workspaces/[workspaceId]/dashboard"]
  Route --> Guard["Workspace layout checks membership + fetches role via RLS"]
  Guard -->|"Valid member"| Shell["Render AppShell + role-aware nav"]
  Guard -->|"Not a member / missing"| NotFound["Return 404 (zero workspace data leaked)"]
```

### 7.3 Project Access Flow (MVP — Workspace-Wide Visibility)

```mermaid
sequenceDiagram
  actor User
  participant Layout as Next.js Server Component
  participant DB as Supabase PostgreSQL (RLS)

  User->>Layout: GET /workspaces/{wsId}/projects/{projectId}
  Layout->>DB: Verify session via getUser()
  Layout->>DB: SELECT project WHERE id = projectId AND workspace_id = wsId
  Note over DB: RLS checks private.is_workspace_member(wsId)
  alt User is member of wsId (any role incl. viewer)
    DB-->>Layout: Project row + scoped overview counts
    Layout-->>User: Render project (edit controls gated by role & created_by)
  else User is outsider or wrong workspace
    DB-->>Layout: 0 rows
    Layout-->>User: Render 404 Not Found
  end
```

*(Note: No `project_members` table in MVP. If added in Phase 6+, RLS will layer project-level checks on top of workspace membership.)*

### 7.4 Task Creation & Update Flow

```mermaid
sequenceDiagram
  actor User
  participant UI as Task Dialog / Kanban Board
  participant SA as Server Action (tasks/actions.ts)
  participant DB as Supabase PostgreSQL (RLS + Triggers)

  User->>UI: Create or move task
  UI->>SA: Submit payload (no trusted user_id/role)
  SA->>SA: getUser() + Zod validate + check workspace role != viewer
  SA->>DB: INSERT/UPDATE tasks under user JWT
  Note over DB: RLS verifies role + workspace boundary<br/>Composite FK checks project belongs to workspace<br/>Trigger verifies assignee is workspace member
  alt Allowed & valid
    DB-->>SA: Updated task row
    SA->>SA: revalidatePath(project & dashboard routes)
    SA-->>UI: { ok: true, data: task }
  else Denied or invalid
    DB-->>SA: Error
    SA-->>UI: { ok: false, error: safeMessage }
    UI-->>User: Revert optimistic UI + show error toast
  end
```

---

## 8. Security Headers Baseline (Configured in Phase 1)

- Global headers via `next.config.ts`:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- Route-specific headers on `/invite/[token]` (Phase 3):
  - `Referrer-Policy: no-referrer`
  - `Cache-Control: no-store, max-age=0`
- Content-Security-Policy (CSP): draft and tighten during Phase 9 hardening once exact Supabase URL and font rules are verified.
