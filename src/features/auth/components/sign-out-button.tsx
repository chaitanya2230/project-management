"use client";

import { LogOut } from "lucide-react";
import { logoutAction } from "@/features/auth/actions";
import { Button } from "@/components/ui/button";

interface SignOutButtonProps {
  variant?: "ghost" | "outline" | "secondary" | "destructive";
  size?: "default" | "sm" | "icon";
  label?: string;
  className?: string;
}

export function SignOutButton({
  variant = "outline",
  size = "default",
  label = "Sign out",
  className,
}: SignOutButtonProps) {
  return (
    <form action={logoutAction}>
      <Button
        type="submit"
        variant={variant}
        size={size}
        aria-label={label}
        title={label}
        className={className}
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        {size !== "icon" ? <span>{label}</span> : null}
      </Button>
    </form>
  );
}
