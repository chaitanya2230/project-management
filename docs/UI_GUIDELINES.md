# TeamBoard — UI/UX Design Guidelines

> **Status:** Phase 0 Proposal — Do NOT implement yet  
> **Working Product Name:** TeamBoard *(temporary)*  
> **Originality Rule:** Clean, modern, calm workspace design crafted specifically for TeamBoard. Do not copy Freedcamp's branding, exact layouts, colors, icons, assets, or copy.

---

## 1. Visual Design Direction

**Design ethos:** *Quiet clarity for busy teams.* High-signal typography, crisp 1px borders, generous breathing room, and restrained color so statuses, priorities, and overdue deadlines pop immediately without visual clutter.

- **Character:** Structured editorial SaaS — flat layered surfaces, minimal heavy shadows, subtle rounded corners, strong tabular alignment for numbers and dates.
- **Anti-patterns to avoid:** Oversized gradients, decorative KPI charts with fake data, cluttered multi-colored cards, low-contrast grey-on-grey text, and hidden actions that only work on hover/drag.

---

## 2. Color System (Light & Dark Themes)

All text/background pairings must meet **WCAG 2.1 AA** (≥ 4.5:1 normal text, ≥ 3:1 large text and UI controls). Implemented via CSS custom properties in Tailwind v4 + shadcn/ui tokens.

### Brand & Surface Tokens

| Token | Light Mode | Dark Mode | Usage |
| --- | --- | --- | --- |
| `--background` | `#F8FAFC` (Cool Off-White) | `#0B1220` (Deep Navy Slate) | App canvas |
| `--surface` | `#FFFFFF` | `#111A2C` | Cards, panels, tables, dialogs |
| `--surface-muted` | `#F1F5F9` | `#182338` | Sidebar hover, Kanban lane bg, subtle chips |
| `--border` | `#E2E8F0` | `#24324B` | Hairline 1px structural borders |
| `--foreground` | `#0F172A` | `#F1F5F9` | Primary headings & body text |
| `--muted-foreground` | `#475569` | `#94A3B8` | Secondary metadata, labels |
| `--primary` | `#0F6E6E` (Deep Slate Teal) | `#2DB2AE` (Soft Teal) | Primary buttons, active nav, focus rings |
| `--primary-foreground` | `#FFFFFF` | `#062020` | Text/icons on `--primary` |
| `--primary-subtle` | `#E6F4F3` | `#123334` | Selected nav pill, subtle highlights |
| `--destructive` | `#B91C1C` | `#F87171` | Delete, overdue critical, error text |
| `--warning` | `#B45309` | `#FBBF24` | Due soon, high priority, archived banner |
| `--success` | `#15803D` | `#4ADE80` | Done status, invite copied, success toast |

### Semantic Task Tokens

| Meaning | Light Badge (BG / Text) | Dark Badge (BG / Text) | Icon Hint |
| --- | --- | --- | --- |
| Status: `todo` | `#F1F5F9` / `#334155` | `#1E293B` / `#CBD5E1` | Hollow circle |
| Status: `in_progress` | `#E0F2FE` / `#0369A1` | `#0C2D48` / `#7DD3FC` | Half circle / clock |
| Status: `done` | `#DCFCE7` / `#166534` | `#0D3321` / `#86EFAC` | Check circle |
| Priority: `low` | `#F1F5F9` / `#475569` | `#1E293B` / `#94A3B8` | Down bar / chevron |
| Priority: `medium` | `#FEF3C7` / `#92400E` | `#3B2809` / `#FCD34D` | Equal bars |
| Priority: `high` | `#FFEDD5` / `#9A3412` | `#431D08` / `#FDBA74` | Up chevron |
| Priority: `urgent` | `#FEE2E2` / `#991B1B` | `#450F12` / `#FCA5A5` | Alert triangle |

*Rule:* Never rely on color alone — always pair status and priority badges with a text label and crisp icon.

---

## 3. Typography, Spacing, Radius & Elevation

- **Fonts** (via `next/font/google`, zero external CDN lag):
  - UI & Headings: `Inter` (weights 400, 500, 600, 700)
  - Monospace (optional for invite links/IDs): `JetBrains Mono` (400, 500)
- **Type Scale:**
  - Page title: `24px / 32px`, `font-semibold`, tight tracking (`-0.02em`)
  - Section heading: `16px / 24px`, `font-semibold`
  - Card title: `14px / 20px`, `font-medium`
  - Body / table cell: `14px / 20px`, `font-normal`
  - Metadata / badge / helper: `12px / 16px`, `font-medium`
  - Numeric counts & dates: `tabular-nums`
- **Spacing System:** 4px base unit (`4`, `8`, `12`, `16`, `20`, `24`, `32`, `48px`).
  - Page content padding: `24px` desktop, `16px` mobile.
  - Card padding: `16px–20px`.
  - Max reading width for forms/settings: `720px`; full-width fluid for Kanban & tables (capped at `1440px` for comfortable reading).
- **Border Radius:**
  - Badges/pills: `9999px` (full) or `6px` for priority tags
  - Buttons / inputs: `8px`
  - Cards / Kanban cards: `10px`
  - Dialogs / drawers / lanes: `12px`
- **Elevation / Shadows:**
  - Prefer 1px `--border` over heavy drop shadows.
  - Cards resting: no shadow (border only).
  - Hover / dropdowns / popovers: `0 4px 12px rgb(15 23 42 / 0.08)` (light), border highlight (dark).
  - Modals / dragging Kanban card: `0 12px 32px rgb(15 23 42 / 0.16)` + subtle `1px` ring.

---

## 4. Navigation Structure & Shell

Required primary navigation slots (honoring earlier MVP override for Calendar):

| # | Item | MVP Status | Route | Notes |
| --- | --- | --- | --- | --- |
| 1 | **Dashboard** | MVP | `/workspaces/[id]/dashboard` | Workspace overview, my assigned tasks, overdue snapshot |
| 2 | **Projects** | MVP | `/workspaces/[id]/projects` | Active/archived project grid + quick create |
| 3 | **Tasks** | MVP | `/workspaces/[id]/tasks` | Cross-project task list with basic filters |
| 4 | **Calendar** | **Post-MVP (Phase 7)** | *(deferred)* | **Conflict note:** Excluded from MVP per user decision. Do **not** ship a dead link in MVP — show it only starting Phase 7 (or optionally display a subtle disabled "Soon" item only if explicitly requested later). |
| 5 | **Team** | MVP | `/workspaces/[id]/team` | Member directory (no emails) + Copyable Invites section |
| 6 | **Settings** | MVP | `/workspaces/[id]/settings` | Workspace details, role info, profile shortcut, danger zone |

### Sidebar Behavior
- **Desktop (`≥ 1024px`):** Fixed left sidebar, `240px` expanded / `64px` icon-only collapsed (toggle persisted per browser in `localStorage`). Top holds TeamBoard wordmark + **Workspace Switcher**; bottom holds user avatar menu + theme toggle (Light / Dark / System).
- **Tablet (`768–1023px`):** Defaults to collapsed rail or slide-over sheet to preserve table/Kanban width.
- **Mobile (`< 768px`):** Hidden behind hamburger button opening an accessible slide-over `Sheet`.

### Top Navigation Bar (`56px` height)
- Left: Mobile menu button + breadcrumb trail (`Workspace / Project / View`).
- Right: Contextual primary action (e.g., `+ New task` / `+ New project`, hidden or disabled with tooltip for `viewer`), theme toggle (or inside user menu), notification bell **(Post-MVP Phase 6)**, and user menu (`Profile`, `Sign out`).

---

## 5. Core Screen Specifications

### Dashboard (`/workspaces/[id]/dashboard`)
- Compact header with greeting, active workspace name, and primary CTA (`+ New project` for editors).
- 4 concise stat cards (real DB counts only): Active Projects, Open Tasks, Overdue, Completed.
- Two-column main grid on desktop (stacked on mobile): **My Tasks** (top 10 upcoming/overdue assigned to current user) and **Active Projects** (compact progress rows).

### Project Cards (`/workspaces/[id]/projects`)
- Clean 1/2/3-column responsive grid (`grid-cols-1 md:grid-cols-2 lg:grid-cols-3`).
- Each card: Status badge (`Active` / `Archived`), project title, 2-line clamped description, linear progress bar (`done / total`), task count, overdue pill (if > 0), and overflow menu (`Edit`, `Archive`/`Restore`, `Delete` — filtered by role).
- Filter toggle: `Active` (default) | `Archived`.

### Project View Tabs (`/workspaces/[id]/projects/[projectId]`)
- Shared header: Project name, description, status pill, edit/archive actions, and segmented tabs: **Overview** | **List** | **Board**.
- **Overview:** Completion bar, counts by status & priority, overdue count, next 5 due tasks, workspace member summary.

### Task Table (List View)
- Horizontal filter bar above table: `Status`, `Priority`, `Assignee`, `Due date` presets, basic text search, `Sort`, and `Clear filters`. All stored in URL query params.
- Columns: `Title` (click opens detail drawer), `Status`, `Priority`, `Assignee` (avatar initials + `display_name` only), `Due Date` (red highlight when overdue and not `done`), `Actions` (role-aware menu).
- Pagination bar below (`25` per page). Compact row height (`44px`), sticky table header on scroll, horizontal scroll wrapper on mobile.

### Kanban Board (3 Columns)
- Columns: **To Do** (`todo`), **In Progress** (`in_progress`), **Done** (`done`).
- Column header: Status icon + title + live task count + subtle `+` quick-add (editors only).
- Kanban Card: concise title (max 2 lines), priority chip, due date chip (overdue highlight), assignee initials avatar, and a compact `⋯` accessible menu (`Move to…`, `Open details`, `Delete` if allowed) so keyboard and mobile users never depend on drag-and-drop.
- Dragging shows crisp border outline + dashed drop indicator; `viewer` sees read-only cards with drag disabled.
- Horizontal snap-scroll container on small screens (`min-w-[280px]` per column).

### Task Detail Interface (Slide-Over Drawer)
- Right-side sheet (`max-w-[520px]` desktop, full screen mobile) so users keep context over List or Kanban.
- Header: Task title (inline edit for editors), status pill, close button, delete button (permission-gated).
- Meta grid: Status, Priority, Assignee (`display_name` only), Due Date, Created By, Last Updated.
- Body: Description textarea/read-only view (plain text with line breaks — no raw HTML).
- Reserved future section dividers (NOT rendered in MVP): Comments, Attachments, Subtasks, Activity.

### Forms, Dialogs & Invites UX
- Use shadcn/ui `Dialog` for short creates/confirmations (Create Workspace, Create Project, Create Task, Create Invite, Delete Confirmation).
- Destructive workspace/project delete dialogs require explicit confirmation (typing the name for workspace deletion).
- **Copyable Invite Banner:** Shown **once** right after creation with a clear warning: *"Copy this link now — it expires in 7 days, works once, and cannot be shown again."* Includes one-click Copy button + `"Copied"` feedback.
- Inline field validation messages directly under each field; preserve entered input on server errors.

### Notifications & Toasts
- **MVP:** Non-intrusive toast notifications (bottom-right desktop, top-center mobile) for action feedback (e.g., `"Task moved to Done"`, `"Invite link copied"`, `"Failed to save — reverted"`). Errors stay visible longer or until dismissed.
- **Post-MVP (Phase 6):** In-app notification center popover from topbar bell icon.

### Empty, Loading & Error States
- **Empty states:** Clear icon, 1-sentence explanation, and single relevant CTA (hidden for `viewer` with read-only phrasing instead). Separate copy for *"no tasks yet"* vs *"no tasks match filters"* (with `"Clear filters"`).
- **Loading states:** Structural skeletons (`Skeleton`) matching card/table/column dimensions — no jarring full-screen spinners on partial tab switches. Buttons show inline spinner + disabled state during submission.
- **Error states:** Friendly plain-language error banners with `"Try again"` button and zero stack traces, SQL errors, or secrets exposed. Dedicated `error.tsx` and `not-found.tsx` boundaries inside workspace routes.

---

## 6. Responsive Breakpoints & Accessibility

| Breakpoint | Width | Key Layout Adaptations |
| --- | --- | --- |
| Mobile | `< 768px` | Drawer nav, single-column grids, card/scroll task list, horizontal Kanban lane scroll, full-screen Task Detail drawer |
| Tablet | `768px – 1023px` | Collapsed sidebar rail, 2-column project grid, compact filter bar wrapping |
| Desktop | `≥ 1024px` | Expanded 240px sidebar, 3-column project grid, full 3-column Kanban side-by-side, 520px Task Detail drawer |

**Accessibility checklist:**
- Keyboard-navigable menus, dialogs, tabs, and Kanban card moves (`Move to…` menu + keyboard sensor).
- Visible `:focus-visible` ring in `--primary`.
- Proper `<label>` bindings, `aria-describedby` for errors, `aria-live="polite"` for toasts/status changes.
- Minimum `44px × 44px` touch targets on mobile actions.
- Respect `prefers-reduced-motion`.

---

## 7. UI Component Inventory (shadcn/ui Base + Custom)

- **Primitives (shadcn/ui — installed incrementally per phase):** `Button`, `Input`, `Textarea`, `Label`, `Select`, `Badge`, `Card`, `Dialog`, `Sheet`, `DropdownMenu`, `Tabs`, `Table`, `Avatar`, `Tooltip`, `Skeleton`, `Separator`, `Alert`, `Popover`, `Calendar` (date picker, Phase 5), `Sonner` (toasts).
- **Custom Shared (`src/components/shared/`):** `AppShell`, `Sidebar`, `Topbar`, `WorkspaceSwitcher`, `ThemeToggle`, `PageHeader`, `EmptyState`, `ErrorBanner`, `ConfirmDialog`, `StatusBadge`, `PriorityBadge`, `DueDateLabel`, `UserAvatar`.
- **Feature Components (co-located per module):** Auth forms, Team/Invite tables & dialogs, Project cards & dialogs, Overview progress cards, Task table/filter bar/drawer, Kanban board/columns/cards.
