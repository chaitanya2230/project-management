import { Shield, ShieldCheck, Eye, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { WorkspaceRole } from "@/types/domain";

const ROLE_META: Record<
  WorkspaceRole,
  {
    label: string;
    variant: "default" | "warning" | "secondary" | "outline";
    icon: typeof Shield;
  }
> = {
  owner: { label: "Owner", variant: "default", icon: ShieldCheck },
  admin: { label: "Admin", variant: "warning", icon: Shield },
  member: { label: "Member", variant: "secondary", icon: User },
  viewer: { label: "Viewer", variant: "outline", icon: Eye },
};

export function RoleBadge({ role }: { role: WorkspaceRole }) {
  const meta = ROLE_META[role];
  const Icon = meta.icon;
  return (
    <Badge variant={meta.variant}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {meta.label}
    </Badge>
  );
}
