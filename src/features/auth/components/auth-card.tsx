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
    <Card className="w-full max-w-[440px] rounded-2xl border border-violet-200/75 bg-white/95 shadow-[0_16px_48px_-20px_rgba(109,40,217,0.22),0_2px_8px_-2px_rgba(15,23,42,0.05)] backdrop-blur-sm dark:border-violet-900/50 dark:bg-[#131022]/95 dark:shadow-[0_20px_50px_-20px_rgba(0,0,0,0.65)]">
      <CardHeader className="px-7 pt-8 pb-5 text-center sm:px-8">
        <CardTitle className="text-[22px] leading-7 font-bold tracking-[-0.025em] text-slate-950 dark:text-white">
          {title}
        </CardTitle>
        <CardDescription className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {description}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5 px-7 pb-8 sm:px-8">
        {children}
        {footer ? (
          <div className="border-t border-violet-100 pt-5 text-center text-sm text-slate-600 dark:border-violet-900/40 dark:text-slate-400">
            {footer}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
