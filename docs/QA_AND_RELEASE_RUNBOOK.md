# TeamBoard — QA, Security & Release Runbook

> **Status:** Ready for Final Verification Pass  
> **Target Budget:** \$0 initial operating cost (verify current free-tier terms and commercial-use eligibility before public deployment).

---

## 1. Local Environment Verification (Run on Node.js 22+)

> *Tip:* If `npm install` stalls inside `OneDrive\Desktop\...`, move or clone the repository outside OneDrive first.

```powershell
node -v   # must be >= 22.0.0
Remove-Item -Recurse -Force node_modules -ErrorAction SilentlyContinue
npm install
npm run typecheck
npm run lint
npm run test
npm run build
```

---

## 2. Hosted Supabase Setup & Sequential Migrations

Copy `.env.example` to `.env.local` and supply **only**:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` *(publishable/anon key only — NEVER a secret/service-role key)*
- `NEXT_PUBLIC_APP_URL` (`http://localhost:3000` for local dev)

Before applying migrations:
1. Rotate any previously exposed Supabase secret/service-role key in Supabase Dashboard.
2. Confirm you are connected to the intended project (`SmartDoc` / `xrjagmmyijaoywtbwqxe`).
3. Apply migrations **in order** (never reset a shared database):
   1. `20261230000001_auth_profiles.sql`
   2. `20261230000002_workspaces_and_roles.sql`
   3. `20261230000003_workspace_invites.sql`
   4. `20261230000004_projects.sql`
   5. `20261230000005_tasks.sql`
   6. `20261230000006_collaboration.sql`
   7. `20261230000007_planning.sql`
   8. `20261230000008_productivity_reporting.sql`
4. Configure Auth URLs in Supabase Dashboard:
   - Site URL: `http://localhost:3000` (update to production URL on release)
   - Redirect URLs: `http://localhost:3000/auth/callback` and `http://localhost:3000/**`

---

## 3. Multi-Account Security & Functional QA Matrix

Use **at least two independent user accounts** (`User A` in Workspace A, `User B` in Workspace B) and test all **4 roles** (`owner`, `admin`, `member`, `viewer`):

- [ ] **Auth:** signup, login, logout, forgot/reset password, unauthenticated redirect to `/login`, open-redirect blocked (`?next=https://evil.example`).
- [ ] **Profiles privacy:** `public.profiles` has no `email` column; member lists never return teammate emails.
- [ ] **Tenant isolation:** User B gets `404` and zero DB rows when accessing Workspace A, its projects, tasks, comments, activity, milestones, dependencies, or time entries.
- [ ] **Last-owner protection:** Cannot remove or demote the sole `owner` of a workspace (even concurrently). Ownership transfer atomically promotes target and demotes caller to `admin`.
- [ ] **Single-use 7-day invites:** Raw token returned once, SHA-256 hash stored, `token_hash` excluded from `SELECT` grant, expired/revoked/reused tokens rejected, concurrent acceptance succeeds for only one user, existing members keep their role without burning the link.
- [ ] **Projects:** Workspace-wide visibility (no `project_members`), `viewer` strictly read-only, `member` edits/archives own projects only, `owner`/`admin` edit/delete any; archived projects block task mutations.
- [ ] **Tasks & Kanban:** Cross-workspace composite FK rejected, non-member assignee rejected, `viewer` blocked in UI/server/DB, `member` deletes own tasks only, Kanban drag-and-drop & `<select>` move persist and revert on error.
- [ ] **Collaboration:** Comments scoped to workspace tasks, `activity_events` rejects client `INSERT`/`UPDATE`/`DELETE`, `notifications` readable/updatable only by recipient, `task-attachments` bucket is private (5 MB max, MIME allow-list, 60s signed URLs).
- [ ] **Planning:** Subtask self-parent/cycles rejected, finish-to-start self-dependencies/cycles/cross-project dependencies rejected, calendar renders UTC-safe persisted dates.
- [ ] **Reporting & CSV:** Real DB counts, `saved_views` strictly owner-private, CSV export neutralizes `=`, `+`, `-`, `@`, `\t`, `\r` formula prefixes.
- [ ] **Optional AI:** Disabled by default; core app works with zero AI keys configured.

---

## 4. Backup, Restore & Rollback

- **Before every production migration:** run a schema + data export (`pg_dump` or Supabase Dashboard backup).
- **Rollback strategy:** use forward compensating migrations rather than destructive resets. Roll back app deployments via Git revert + host rollback to the previous green build.
- **Free-tier terms check:** Do **not** assume Vercel Hobby permits commercial SaaS usage. Confirm current hosting and Supabase free-tier limits, pause policies, and commercial terms before public launch.
- **Dependency advisories:** Review `npm audit` findings (including transitive `postcss` under `next@15.5.31`) before production; plan a controlled upgrade to Next.js 16 when approved.
