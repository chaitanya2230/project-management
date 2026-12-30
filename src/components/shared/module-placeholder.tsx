import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface ModulePlaceholderProps {
  title: string;
  phase: string;
  description: string;
  icon: ReactNode;
  plannedItems: readonly string[];
}

export function ModulePlaceholder({
  title,
  phase,
  description,
  icon,
  plannedItems,
}: ModulePlaceholderProps) {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--primary-subtle)] text-[var(--primary)]">
            {icon}
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
              {title}
            </h1>
          </div>
          <Badge variant="secondary" className="ml-auto">
            {phase}
          </Badge>
        </div>
        <p className="text-sm text-[var(--muted-foreground)]">{description}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Planned for this module</CardTitle>
          <CardDescription>
            No live backend data, authentication, or mock statistics are wired in Phase 1.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-sm text-[var(--muted-foreground)]">
            {plannedItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
