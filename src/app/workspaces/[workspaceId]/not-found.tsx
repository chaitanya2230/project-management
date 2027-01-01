import Link from "next/link";
import { ShieldX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function WorkspaceNotFound() {
  return (
    <main className="relative flex min-h-screen items-center justify-center bg-[var(--background)] p-4">
      <div
        aria-hidden="true"
        className="tb-dot-grid pointer-events-none fixed inset-0 opacity-35 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]"
      />
      <Card className="relative z-10 w-full max-w-md rounded-2xl shadow-[var(--shadow-md)]">
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted-foreground)]">
            <ShieldX className="h-6 w-6" aria-hidden="true" />
          </div>
          <CardTitle className="text-lg">Workspace unavailable</CardTitle>
          <CardDescription>
            This workspace does not exist or you do not have permission to view it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild size="lg" className="w-full">
            <Link href="/dashboard">Return to dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
