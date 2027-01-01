import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] leading-4 font-medium whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        default: "border-[var(--primary-border)] bg-[var(--primary-subtle)] text-[var(--primary)]",
        secondary:
          "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--foreground-secondary)]",
        outline: "border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)]",
        warning: "border-[var(--warning-border)] bg-[var(--warning-subtle)] text-[var(--warning)]",
        success: "border-[var(--success-border)] bg-[var(--success-subtle)] text-[var(--success)]",
        destructive:
          "border-[var(--destructive-border)] bg-[var(--destructive-subtle)] text-[var(--destructive)]",
        info: "border-[var(--info-border)] bg-[var(--info-subtle)] text-[var(--info)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span data-slot="badge" className={cn(badgeVariants({ variant, className }))} {...props} />
  );
}
