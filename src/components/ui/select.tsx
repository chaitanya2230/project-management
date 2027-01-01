import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export const selectControlClasses =
  "flex h-9 w-full appearance-none rounded-lg border border-[var(--border)] bg-[var(--surface)] py-1.5 pr-8 pl-3 text-sm text-[var(--foreground)] shadow-[var(--shadow-xs)] transition-[border-color,box-shadow,background-color] duration-150 hover:border-[var(--border-strong)] focus-visible:border-[var(--ring)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]/25 disabled:cursor-not-allowed disabled:bg-[var(--surface-muted)] disabled:opacity-60";

export interface SelectProps extends React.ComponentProps<"select"> {
  wrapperClassName?: string;
}

export function Select({ className, wrapperClassName, children, ...props }: SelectProps) {
  return (
    <div className={cn("relative flex items-center", wrapperClassName)}>
      <select data-slot="select" className={cn(selectControlClasses, className)} {...props}>
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-[var(--muted-foreground)]"
        aria-hidden="true"
      />
    </div>
  );
}
