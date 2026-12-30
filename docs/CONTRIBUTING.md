# Contributing Guide — Two-Developer Collaboration

> **Status:** Phase 0 Draft — Pending User Approval  
> **Repository Strategy:** One GitHub repository, trunk-based short-lived feature branches merging into `main` via reviewed Pull Requests.

---

## 1. Roles & Module Ownership

Clear ownership minimizes merge conflicts and keeps security boundaries reviewed consistently.

### Developer A — Platform Owner
- Repository foundation, CI, config, lint/typecheck/test setup
- Architecture & ADRs (`docs/architecture/`, `docs/decisions/`)
- Authentication & `profiles` module (`src/features/auth/`, `src/app/(auth)/`, `src/lib/supabase/`)
- Workspaces, membership, roles & invites (`src/features/workspaces/`, `src/features/team/`, `src/features/invites/`)
- Database schema stewardship, RLS policies, `private` helper functions, security reviews
- Shared UI primitives & app shell (`src/components/ui/`, `src/components/shared/`)
- Integration, free-tier hosting & deployment

### Developer B — Product Feature Owner
- Projects module (`src/features/projects/`, project pages & overview)
- Tasks module (`src/features/tasks/`, task CRUD, list view & basic filters)
- Kanban board (`src/features/tasks/components/kanban-*`)
- Task detail drawer & task UX states
- Future collaboration & planning modules (comments, attachments, calendar, milestones, etc.)

### Shared Areas (Coordinate Before Editing)
- `src/types/` (shared TypeScript contracts — agree on shape in PR or issue first)
- `src/lib/constants.ts` (roles, task statuses, priorities, invite constants)
- `package.json` & `package-lock.json` (discuss before adding any dependency; avoid parallel lockfile edits)
- `src/app/layout.tsx` & `src/app/globals.css`
- `supabase/migrations/` (strict single-author lock — see Section 5)

---

## 2. Branch Naming Conventions

Always branch from an up-to-date `main`:

- Feature work: `feat/<module>-<short-description>` (e.g., `feat/auth-password-recovery`, `feat/tasks-kanban-board`)
- Bug fix: `fix/<module>-<short-description>` (e.g., `fix/invites-expiry-check`)
- Database migration: `db/<number>-<short-description>` (e.g., `db/0003-workspace-invites`)
- Security hardening: `sec/<short-description>`
- Docs only: `docs/<short-description>`
- Refactor / maintenance: `chore/<short-description>`

Delete merged branches after PR completion. Never push directly to `main` once the team starts collaborating.

---

## 3. Commit Conventions

Use **Conventional Commits** with concise, meaningful messages:

```text
<type>(<scope>): <imperative summary>
```

Allowed types: `feat`, `fix`, `db`, `sec`, `docs`, `test`, `refactor`, `chore`.  
Examples:
- `feat(invites): add single-use 7-day copyable invite creation`
- `db(tasks): add composite workspace foreign key and RLS policies`
- `fix(kanban): revert card position on server rejection`
- `docs(architecture): finalize phase 0 database design`

Commit after a working slice is verified — never commit `.env.local`, real tokens, build artifacts (`.next`), or unreviewed secrets.

---

## 4. Pull Request & Code Review Workflow

1. Keep PRs small and tied to **one milestone or vertical slice** (target < 400 lines of logic excluding generated files/types).
2. Rebase or merge latest `main` locally and resolve conflicts before marking Ready for Review.
3. Run locally and paste real outputs in the PR description (using `.github/pull_request_template.md`):
   - `npm run lint`
   - `npm run typecheck`
   - `npm test`
   - `npm run build`
4. **Code Review Rules:**
   - Every PR touching code or migrations requires review by the **other developer** (no self-merging security-sensitive PRs).
   - **Mandatory Developer A security sign-off** on any PR touching: `supabase/migrations/`, RLS policies, `src/lib/supabase/`, `src/features/auth/`, `src/features/invites/`, role/permission checks, or environment variables.
   - Reviewers verify: tenant isolation (`workspace_id`), no client-trusted roles/IDs, `viewer` read-only enforcement, private teammate emails, loading/empty/error states, and no unnecessary dependencies.
   - Squash-merge (or standard merge) only after checks and reviews pass.

---

## 5. Database Migration Rules (Single-Author Lock)

Because both developers currently share **one free hosted Supabase dev database**, migration discipline is critical:

1. **Only one developer may author a database migration at a time.** Post a quick claim (issue/chat note: `"Claiming next migration: 000X-<name>"`) before creating the file.
2. Name migrations sequentially with UTC timestamp or zero-padded order supported by Supabase CLI (`YYYYMMDDHHMMSS_<description>.sql`).
3. **Never edit, rename, or delete a migration that has already been merged to `main` or applied to the shared dev DB.** Write a new forward migration instead.
4. Every new table migration **must** include:
   - `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`
   - Explicit `REVOKE ALL ON ... FROM anon;` (and `PUBLIC` where appropriate)
   - Explicit `SELECT`, `INSERT`, `UPDATE`, `DELETE` policies
   - Foreign keys, check constraints, and indexes for common filters/joins
5. Never run `supabase db reset` or destructive `DROP`/`TRUNCATE` commands against the shared hosted dev database without explicit approval from both developers / project owner.
6. After applying a migration, regenerate/update `src/types/database.ts` in the same PR so Developer B builds against exact column types.

---

## 6. Shared TypeScript Contracts & Integration

- Centralize database types in `src/types/database.ts` (generated/updated by Developer A after each migration).
- Centralize domain DTOs and shared action return envelopes in `src/types/domain.ts`:
  ```ts
  export type ActionResult<T> =
    | { ok: true; data: T }
    | { ok: false; error: string; fieldErrors?: Record<string, string> };
  ```
- Define module API contracts (input schemas + return types) **before** parallel UI work starts so Developer B can build UI cleanly against typed contracts.
- **Integration procedure:** Integrate at the end of every phase (or twice weekly). Verify end-to-end flows together (e.g., Auth → Workspace → Invite → Project → Task) with two separate test accounts before starting the next phase.

---

## 7. Conflict Resolution

- **Code conflicts:** Rebase feature branch on `main`, fix conflicts carefully keeping both devs' intent, re-run `lint`, `typecheck`, `test`, and `build`.
- **Package lockfile conflicts (`package-lock.json`):** Accept `main`'s lockfile, re-run `npm install`, commit the clean result. Never hand-edit `package-lock.json`.
- **Migration timestamp conflicts:** The second PR to land must rename its unmerged migration to a newer timestamp, adjust if it overlaps schema changes, and re-test against a fresh verification run.
- **Architecture / permission disagreements:** Pause coding, record the decision briefly under `docs/decisions/00X-<topic>.md`, and get explicit approval from the project owner.

---

## 8. Secret & Environment Hygiene

- Use `.env.example` with variable names and safe placeholders only.
- Each developer creates their own local `.env.local` (never committed).
- Never share secrets in GitHub issues, PR descriptions, code comments, or AI prompts intended for commits.
- Never place `SUPABASE_SERVICE_ROLE_KEY` in any `NEXT_PUBLIC_*` variable or client module.
