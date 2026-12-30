"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Flag } from "lucide-react";
import type { CalendarEventItem } from "@/features/planning/queries";
import { buildCalendarMonthCells } from "@/features/planning/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function CalendarView({ items }: { items: CalendarEventItem[] }) {
  const now = new Date();
  const [year, setYear] = React.useState(now.getUTCFullYear());
  const [month, setMonth] = React.useState(now.getUTCMonth());
  const [mode, setMode] = React.useState<"month" | "list">("month");

  const monthLabel = new Date(Date.UTC(year, month, 1)).toLocaleString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  const cells = React.useMemo(() => buildCalendarMonthCells(year, month), [year, month]);

  const byDate = React.useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    for (const item of items) {
      const list = map.get(item.date) ?? [];
      list.push(item);
      map.set(item.date, list);
    }
    return map;
  }, [items]);

  const goPrev = () => {
    if (month === 0) {
      setYear((y) => y - 1);
      setMonth(11);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const goNext = () => {
    if (month === 11) {
      setYear((y) => y + 1);
      setMonth(0);
    } else {
      setMonth((m) => m + 1);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="icon" aria-label="Previous month" onClick={goPrev}>
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <CardTitle className="min-w-[10rem] text-center text-base">{monthLabel}</CardTitle>
          <Button type="button" variant="outline" size="icon" aria-label="Next month" onClick={goNext}>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-0.5">
          <Button
            type="button"
            variant={mode === "month" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setMode("month")}
          >
            Month
          </Button>
          <Button
            type="button"
            variant={mode === "list" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setMode("list")}
          >
            List
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        {mode === "month" ? (
          <div className="overflow-x-auto">
            <div className="grid min-w-[640px] grid-cols-7 gap-px rounded-md border border-[var(--border)] bg-[var(--border)]">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="bg-[var(--surface-muted)] px-2 py-1.5 text-center text-xs font-medium text-[var(--muted-foreground)]"
                >
                  {day}
                </div>
              ))}
              {cells.map((dateStr, idx) => {
                if (!dateStr) {
                  return <div key={`empty-${idx}`} className="min-h-[5.5rem] bg-[var(--surface-muted)]/40" />;
                }
                const dayItems = byDate.get(dateStr) ?? [];
                const dayNumber = Number.parseInt(dateStr.slice(-2), 10);
                return (
                  <div key={dateStr} className="flex min-h-[5.5rem] flex-col gap-1 bg-[var(--surface)] p-1.5">
                    <span className="text-xs font-medium text-[var(--muted-foreground)]">{dayNumber}</span>
                    {dayItems.slice(0, 3).map((ev) => (
                      <div
                        key={`${ev.kind}-${ev.id}`}
                        className={`truncate rounded px-1.5 py-0.5 text-[11px] ${
                          ev.kind === "milestone"
                            ? "bg-[var(--primary-subtle)] font-medium text-[var(--primary)]"
                            : "bg-[var(--surface-muted)] text-[var(--foreground)]"
                        }`}
                        title={`${ev.title} (${ev.projectName})`}
                      >
                        {ev.kind === "milestone" ? "◆ " : ""}
                        {ev.title}
                      </div>
                    ))}
                    {dayItems.length > 3 ? (
                      <span className="text-[10px] text-[var(--muted-foreground)]">
                        +{dayItems.length - 3} more
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-sm text-[var(--muted-foreground)]">
            No scheduled tasks or milestones yet.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {items.map((ev) => (
              <li key={`${ev.kind}-${ev.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div className="flex items-center gap-2">
                  {ev.kind === "milestone" ? (
                    <Flag className="h-3.5 w-3.5 text-[var(--primary)]" aria-hidden="true" />
                  ) : null}
                  <span className="font-medium text-[var(--foreground)]">{ev.title}</span>
                  <span className="text-xs text-[var(--muted-foreground)]">{ev.projectName}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{ev.kind === "milestone" ? "Milestone" : ev.status.replace("_", " ")}</Badge>
                  <span className="font-mono text-xs text-[var(--muted-foreground)]">{ev.date}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
