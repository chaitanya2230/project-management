import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const alertVariants = cva(
  "flex w-full items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm leading-snug",
  {
    variants: {
      variant: {
        default: "border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--foreground)]",
        destructive:
          "border-[var(--destructive-border)] bg-[var(--destructive-subtle)] text-[var(--destructive)]",
        success: "border-[var(--success-border)] bg-[var(--success-subtle)] text-[var(--success)]",
        warning: "border-[var(--warning-border)] bg-[var(--warning-subtle)] text-[var(--warning)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface AlertProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof alertVariants> {}

export function Alert({ className, variant, role = "status", ...props }: AlertProps) {
  return (
    <div
      data-slot="alert"
      role={role}
      className={cn(alertVariants({ variant, className }))}
      {...props}
    />
  );
}
