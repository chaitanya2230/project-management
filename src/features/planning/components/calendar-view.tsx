"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Flag } from "lucide-react";
import type { CalendarEventItem } from "@/features/planning/queries";
import { buildCalendarMonthCells } from "@/features/planning/utils";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function CalendarView({ items }: { items: CalendarEventItem[] }) {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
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
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Previous month"
            onClick={goPrev}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <CardTitle className="min-w-[10.5rem] text-center text-sm font-semibold">
            {monthLabel}
          </CardTitle>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Next month"
            onClick={goNext}
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-0.5">
          <button
            type="button"
            onClick={() => setMode("month")}
            className={`cursor-pointer rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              mode === "month"
                ? "bg-[var(--surface)] text-[var(--foreground)] shadow-[var(--shadow-xs)]"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            Month
          </button>
          <button
            type="button"
            onClick={() => setMode("list")}
            className={`cursor-pointer rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              mode === "list"
                ? "bg-[var(--surface)] text-[var(--foreground)] shadow-[var(--shadow-xs)]"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            List
          </button>
        </div>
      </CardHeader>

      <CardContent className="pt-5">
        {mode === "month" ? (
          <div className="overflow-x-auto">
            <div className="grid min-w-[660px] grid-cols-7 gap-px overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--border)]">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="bg-[var(--surface-subtle)] px-2 py-2 text-center text-[11px] font-semibold tracking-wide text-[var(--muted-foreground)] uppercase"
                >
                  {day}
                </div>
              ))}
              {cells.map((dateStr, idx) => {
                if (!dateStr) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="min-h-[6rem] bg-[var(--surface-subtle)]/55"
                    />
                  );
                }
                const dayItems = byDate.get(dateStr) ?? [];
                const dayNumber = Number.parseInt(dateStr.slice(-2), 10);
                const isToday = dateStr === todayStr;
                return (
                  <div
                    key={dateStr}
                    className={`flex min-h-[6rem] flex-col gap-1 p-1.5 ${
                      isToday ? "bg-[var(--primary-subtle)]/35" : "bg-[var(--surface)]"
                    }`}
                  >
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] font-medium tabular-nums ${
                        isToday
                          ? "bg-[var(--primary)] font-semibold text-[var(--primary-foreground)]"
                          : "text-[var(--muted-foreground)]"
                      }`}
                    >
                      {dayNumber}
                    </span>
                    {dayItems.slice(0, 3).map((ev) => (
                      <div
                        key={`${ev.kind}-${ev.id}`}
                        className={`truncate rounded-md border px-1.5 py-0.5 text-[11px] ${
                          ev.kind === "milestone"
                            ? "border-[var(--primary-border)] bg-[var(--primary-subtle)] font-medium text-[var(--primary)]"
                            : "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--foreground)]"
                        }`}
                        title={`${ev.title} (${ev.projectName})`}
                      >
                        {ev.kind === "milestone" ? "◆ " : ""}
                        {ev.title}
                      </div>
                    ))}
                    {dayItems.length > 3 ? (
                      <span className="px-1 font-mono text-[10px] text-[var(--muted-foreground)]">
                        +{dayItems.length - 3} more
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            compact
            icon={<Flag className="h-4 w-4" aria-hidden="true" />}
            title="No scheduled tasks or milestones yet"
            description="Add due dates to tasks or create milestones below to populate the schedule."
          />
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {items.map((ev) => (
              <li
                key={`${ev.kind}-${ev.id}`}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
              >
                <div className="flex items-center gap-2.5">
                  {ev.kind === "milestone" ? (
                    <Flag className="h-3.5 w-3.5 text-[var(--primary)]" aria-hidden="true" />
                  ) : null}
                  <span className="font-medium text-[var(--foreground)]">{ev.title}</span>
                  <span className="rounded-md bg-[var(--surface-muted)] px-2 py-0.5 text-xs text-[var(--muted-foreground)]">
                    {ev.projectName}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={ev.kind === "milestone" ? "default" : "outline"}>
                    {ev.kind === "milestone" ? "Milestone" : ev.status.replace("_", " ")}
                  </Badge>
                  <span className="font-mono text-xs tabular-nums text-[var(--muted-foreground)]">
                    {ev.date}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
