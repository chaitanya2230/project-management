import Link from "next/link";
import { CalendarDays, FolderKanban, KanbanSquare, MessageSquareText } from "lucide-react";
import { cn } from "@/lib/utils";

interface ProjectSubNavProps {
  workspaceId: string;
  projectId: string;
  active: "overview" | "board" | "calendar" | "discussions";
}

export function ProjectSubNav({ workspaceId, projectId, active }: ProjectSubNavProps) {
  const base = `/workspaces/${workspaceId}/projects/${projectId}`;
  const items = [
    {
      key: "overview" as const,
      label: "Overview & Tasks",
      href: base,
      icon: FolderKanban,
    },
    {
      key: "board" as const,
      label: "Kanban",
      href: `${base}?view=board`,
      icon: KanbanSquare,
    },
    {
      key: "calendar" as const,
      label: "Calendar",
      href: `${base}/calendar`,
      icon: CalendarDays,
    },
    {
      key: "discussions" as const,
      label: "Discussions",
      href: `${base}/discussions`,
      icon: MessageSquareText,
    },
  ];

  return (
    <nav
      aria-label="Project navigation"
      className="flex flex-wrap items-center gap-1 border-b border-[var(--border)]"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isCurrent = active === item.key;
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={isCurrent ? "page" : undefined}
            className={cn(
              "relative inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
              isCurrent
                ? "border-[var(--primary)] text-[var(--primary)]"
                : "border-transparent text-[var(--muted-foreground)] hover:border-[var(--border-strong)] hover:text-[var(--foreground)]",
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
