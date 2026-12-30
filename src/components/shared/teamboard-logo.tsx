import { cn } from "@/lib/utils";
import { APP_NAME } from "@/lib/constants";

interface TeamBoardLogoProps {
  collapsed?: boolean;
  className?: string;
}

export function TeamBoardLogo({ collapsed = false, className }: TeamBoardLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="28" height="28" rx="8" fill="var(--primary)" />
        <rect x="6" y="7" width="6" height="14" rx="2" fill="var(--primary-foreground)" />
        <rect
          x="15"
          y="7"
          width="7"
          height="6"
          rx="2"
          fill="var(--primary-foreground)"
          fillOpacity="0.9"
        />
        <rect
          x="15"
          y="15"
          width="7"
          height="6"
          rx="2"
          fill="var(--primary-foreground)"
          fillOpacity="0.55"
        />
      </svg>
      {!collapsed ? (
        <span className="text-base font-semibold tracking-tight text-[var(--foreground)]">
          {APP_NAME}
        </span>
      ) : null}
    </span>
  );
}
