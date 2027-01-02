import {
  CalendarCheck2,
  Code2,
  FolderKanban,
  Globe,
  LayoutTemplate,
  Megaphone,
} from "lucide-react";

interface TemplateIconProps {
  name: string | null | undefined;
  color?: string | null;
  className?: string;
}

function getIconComponent(name: string | null | undefined) {
  switch (name) {
    case "folder-kanban":
      return FolderKanban;
    case "code-2":
      return Code2;
    case "globe":
      return Globe;
    case "megaphone":
      return Megaphone;
    case "calendar-check-2":
      return CalendarCheck2;
    default:
      return LayoutTemplate;
  }
}

export function TemplateIcon({ name, color, className = "h-4 w-4" }: TemplateIconProps) {
  const Icon = getIconComponent(name);
  const accent = color ?? "#0f6e6e";
  return (
    <span
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-black/5 dark:border-white/10"
      style={{ backgroundColor: `${accent}1a`, color: accent }}
      aria-hidden="true"
    >
      <Icon className={className} />
    </span>
  );
}
