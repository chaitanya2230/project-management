# TeamBoard

Original multi-user project and team management web application (*TeamBoard* is a temporary working name). Built incrementally on a **$0 free-tier target** with strong server-side and PostgreSQL Row Level Security (RLS) foundations.

## Tech Stack

- **Frontend:** Next.js (App Router), React, TypeScript (strict), Tailwind CSS, shadcn/ui, Lucide icons
- **Backend (Phase 2+):** Supabase (Auth + PostgreSQL, `@supabase/supabase-js`, `@supabase/ssr`)
- **Testing & Quality:** Vitest, React Testing Library, ESLint, Prettier
- **Tooling:** npm, Git, GitHub

## Current Status

- **Phase 0:** Documentation, architecture, database design & ADRs complete ([docs/](docs/)).
- **Phase 1:** Repository foundation & minimal TeamBoard application shell complete locally.
- **Phase 2:** Authentication & `profiles` implemented locally (hosted DB migration apply & live verification pending).
- **Phase 3:** Workspaces, 4 roles & single-use 7-day copyable invites implemented locally (hosted DB migration apply & live verification pending).
- **Phase 4:** Projects module implemented locally (workspace-wide visibility, no `project_members`; checks & hosted DB pending).
- **Phase 5:** Tasks, URL-synced basic list filters, 3-column Kanban board & live overview metrics implemented locally (completes MVP code; checks & hosted DB pending).
- **Phase 6:** Collaboration module implemented locally (comments, append-only activity feed, recipient-only notifications, private `task-attachments` bucket).
- **Phase 7:** Advanced planning implemented locally (calendar, milestones, subtasks, finish-to-start dependencies with cycle prevention).
- **Phase 8:** Productivity & reporting implemented locally (time tracking, real-DB progress/workload reports, formula-injection-safe CSV export, workspace-scoped templates, personal saved views).
- **Phases 9–10:** Disabled-by-default AI boundary (`src/features/ai/provider.ts`), GitHub Actions CI (`.github/workflows/ci.yml`), and QA/release runbook ([docs/QA_AND_RELEASE_RUNBOOK.md](docs/QA_AND_RELEASE_RUNBOOK.md)).
- **Milestones 1–3 Extensions:** **Project Templates** (`000009`), **Project Discussions** (`000010`), and **Project Calendar** (`000011`) — see [docs/MODULES_TEMPLATES_DISCUSSIONS_CALENDAR.md](docs/MODULES_TEMPLATES_DISCUSSIONS_CALENDAR.md).
- **Next:** Use **Node 22 LTS** (matching CI), run `typecheck`/`lint`/`test`/`build`, verify live multi-account RLS across Migrations `000001`–`000011`, and follow the deployment checklist.

See [docs/DEVELOPMENT_STATUS.md](docs/DEVELOPMENT_STATUS.md) and [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) for current audit status and Phases 0–10.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy environment placeholders (needed starting Phase 2):
   ```bash
   cp .env.example .env.local
   ```
   Never commit `.env.local` or put `SUPABASE_SERVICE_ROLE_KEY` in any `NEXT_PUBLIC_*` variable.
3. Start the dev server:
   ```bash
   npm run dev
   ```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Create production build |
| `npm run start` | Run production build locally |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript strict typecheck (`tsc --noEmit`) |
| `npm run test` | Run Vitest unit & component tests once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run format` | Format source & config files with Prettier |

## Project Structure

```text
src/
  app/
    (app)/       # App shell routes (placeholder pages in Phase 1)
    (auth)/      # Reserved for Phase 2 authentication pages
  components/
    ui/          # shadcn/ui primitives
    layout/      # AppShell, Sidebar, Topbar
    shared/      # ThemeProvider, ThemeToggle, TeamBoardLogo, ModulePlaceholder
  features/      # auth, workspaces, projects, tasks (reserved lightweight modules)
  hooks/         # Reusable client hooks
  lib/           # Constants and utilities
  types/         # Shared TypeScript contracts
public/          # Static assets
docs/            # Phase 0 specifications, architecture, ADR & contributing guide
.agent/          # Antigravity rules and workflows
tests/           # Vitest setup and test suites
```

## Documentation

- [Project Brief](docs/PROJECT_BRIEF.md)
- [Requirements](docs/REQUIREMENTS.md)
- [UI Guidelines](docs/UI_GUIDELINES.md)
- [Contributing & Two-Dev Workflow](docs/CONTRIBUTING.md)
- [Development Roadmap](docs/DEVELOPMENT_ROADMAP.md)
- [Risk Register](docs/RISK_REGISTER.md)
- [System Architecture](docs/architecture/SYSTEM_ARCHITECTURE.md)
- [Database Design](docs/architecture/DATABASE_DESIGN.md)
- [Authentication Design](docs/architecture/AUTHENTICATION_DESIGN.md)
- [Authorization Design](docs/architecture/AUTHORIZATION_DESIGN.md)
- [ADR-001 Architecture Baseline](docs/decisions/001-architecture-baseline.md)
