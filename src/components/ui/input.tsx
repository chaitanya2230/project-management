import * as React from "react";
import { cn } from "@/lib/utils";

export function Input({ className, type = "text", ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "flex h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--foreground)] shadow-[var(--shadow-xs)] transition-[border-color,box-shadow,background-color] duration-150 placeholder:text-[var(--muted-foreground)]/80 hover:border-[var(--border-strong)] focus-visible:border-[var(--ring)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]/25 disabled:cursor-not-allowed disabled:bg-[var(--surface-muted)] disabled:opacity-60 aria-invalid:border-[var(--destructive)] aria-invalid:focus-visible:ring-[var(--destructive)]/25",
        className,
      )}
      {...props}
    />
  );
}
