import type { ReactNode } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface AuthCardProps {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <Card className="w-full max-w-[420px] rounded-2xl border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-md)]">
      <CardHeader className="px-7 pt-7 pb-4">
        <CardTitle className="text-xl font-semibold tracking-[-0.02em] text-[var(--foreground)]">
          {title}
        </CardTitle>
        <CardDescription className="text-sm text-[var(--muted-foreground)]">
          {description}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5 px-7 pb-7">
        {children}
        {footer ? (
          <div className="border-t border-[var(--border)] pt-4 text-center text-sm text-[var(--muted-foreground)]">
            {footer}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
