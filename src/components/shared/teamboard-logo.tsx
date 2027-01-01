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
        className="shrink-0 shadow-[var(--shadow-xs)] rounded-lg"
      >
        <rect width="28" height="28" rx="7" fill="var(--primary)" />
        <rect x="5.5" y="6.5" width="6.5" height="15" rx="1.75" fill="var(--primary-foreground)" />
        <rect
          x="14.5"
          y="6.5"
          width="8"
          height="6.5"
          rx="1.75"
          fill="var(--primary-foreground)"
          fillOpacity="0.92"
        />
        <rect
          x="14.5"
          y="15.25"
          width="8"
          height="6.25"
          rx="1.75"
          fill="var(--primary-foreground)"
          fillOpacity="0.52"
        />
      </svg>
      {!collapsed ? (
        <span className="text-[15px] font-semibold tracking-[-0.02em] text-[var(--foreground)]">
          {APP_NAME}
        </span>
      ) : null}
    </span>
  );
}
