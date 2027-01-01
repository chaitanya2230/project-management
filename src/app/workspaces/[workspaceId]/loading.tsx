export default function WorkspaceLoading() {
  return (
    <div className="mx-auto flex w-full max-w-6xl animate-pulse flex-col gap-6" aria-busy="true">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-[var(--surface-muted)]" />
          <div className="space-y-2">
            <div className="h-6 w-44 rounded-md bg-[var(--surface-muted)]" />
            <div className="h-3.5 w-64 rounded-md bg-[var(--surface-muted)]" />
          </div>
        </div>
        <div className="h-9 w-28 rounded-lg bg-[var(--surface-muted)]" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-24 rounded-xl border border-[var(--border)] bg-[var(--surface)]"
          />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="h-64 rounded-xl border border-[var(--border)] bg-[var(--surface)] lg:col-span-2" />
        <div className="h-64 rounded-xl border border-[var(--border)] bg-[var(--surface)]" />
      </div>
    </div>
  );
}
