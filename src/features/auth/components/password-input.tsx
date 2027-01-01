"use client";

import * as React from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface PasswordInputProps extends Omit<React.ComponentProps<"input">, "type"> {
  showLabel?: string;
  hideLabel?: string;
}

export function PasswordInput({
  className,
  disabled,
  showLabel = "Show password",
  hideLabel = "Hide password",
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = React.useState(false);

  return (
    <div className="relative flex items-center">
      <Lock
        className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400 dark:text-slate-500"
        aria-hidden="true"
      />
      <Input
        {...props}
        type={visible ? "text" : "password"}
        disabled={disabled}
        className={cn(
          "h-10 rounded-xl border-slate-200 bg-white pr-10 pl-9.5 text-slate-950 placeholder:text-slate-400 hover:border-violet-300 focus-visible:border-violet-500 focus-visible:ring-violet-500/20 dark:border-violet-900/60 dark:bg-[#0e0b1a] dark:text-slate-50 dark:placeholder:text-slate-500 dark:hover:border-violet-700 dark:focus-visible:border-violet-400",
          className,
        )}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        disabled={disabled}
        aria-label={visible ? hideLabel : showLabel}
        aria-pressed={visible}
        title={visible ? hideLabel : showLabel}
        className="absolute right-2 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-violet-50 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:pointer-events-none disabled:opacity-50 dark:text-slate-500 dark:hover:bg-violet-950/60 dark:hover:text-violet-300"
      >
        {visible ? (
          <EyeOff className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Eye className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
