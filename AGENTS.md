# Repository Agent Instructions

You are working on **TeamBoard** (temporary working name), an original project and team management web application inspired by common project-management workflows.

## Product and scope
- Read `docs/PROJECT_BRIEF.md` and `docs/decisions/001-architecture-baseline.md` before implementation.
- Build the MVP first: authentication (`profiles`), workspaces & 4 roles (`owner`/`admin`/`member`/`viewer`), single-use 7-day copyable invites, projects (workspace-wide, no `project_members`), tasks (`todo`/`in_progress`/`done`), task list with basic filters, and Kanban board.
- Keep teammate emails private. Calendar, comments, activity feed, attachments, reports, and AI are post-MVP.
- Do not implement every advanced feature in one pass.
- Do not copy Freedcamp branding, proprietary text, source code, or assets. Use an original product identity.

## Engineering defaults
- Preferred stack: Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, Supabase Auth, PostgreSQL.
- Use the conventions already present in the repository. Do not replace working architecture without explaining why and getting approval.
- Prefer small, composable components and typed service functions.
- Validate inputs at trust boundaries. Handle loading, empty, success, and error states.
- Keep UI responsive and accessible.
- Avoid unnecessary dependencies. Explain the reason before adding a major dependency.

## Security requirements
- Treat all browser input as untrusted.
- Enforce authorization on the server and in Supabase Row Level Security (RLS); hiding a button is not security.
- Scope workspace data to verified membership. Verify project-level access where applicable.
- Never expose service-role keys, database passwords, private API keys, or secrets to browser code.
- Never commit `.env`, `.env.local`, credentials, tokens, or real user data.
- Use private storage buckets and authorize file reads/writes.
- Do not weaken or disable RLS to make a feature pass.
- Add or update tests for authorization boundaries.

## Free-tier requirements
- Target $0 initial operating cost using eligible free plans.
- Do not enable paid services, paid API usage, billing, or upgrades without explicit user approval.
- Do not promise unlimited capacity or permanent free hosting.
- Keep AI features optional and ensure core workflows work without model access.
- Check current provider limits and terms before deployment; report assumptions and possible costs.

## Agent operating procedure
1. Inspect the repository and report its current state.
2. State the intended milestone and acceptance criteria.
3. Before broad edits, list the files you expect to create/change.
4. Implement one milestone at a time.
5. Run available lint, typecheck, unit tests, end-to-end tests, and production build.
6. Report exact commands and results. Never claim a check passed unless it was run.
7. Summarize changed files, migrations, security implications, and manual setup required.
8. Stop and ask before destructive changes, schema resets, paid services, or major architecture changes.

## Git hygiene
- Use meaningful commits after a milestone is reviewed.
- Keep `.env.example` updated with variable names and safe placeholders only.
- Do not commit generated build output, local databases, secrets, or temporary files.
