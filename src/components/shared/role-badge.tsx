import { Badge } from "@/components/ui/badge";
import type { WorkspaceRole } from "@/types/domain";

const ROLE_LABELS: Record<WorkspaceRole, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
  viewer: "Viewer",
};

const ROLE_VARIANTS: Record<WorkspaceRole, "default" | "warning" | "secondary" | "outline"> = {
  owner: "default",
  admin: "warning",
  member: "secondary",
  viewer: "outline",
};

export function RoleBadge({ role }: { role: WorkspaceRole }) {
  return <Badge variant={ROLE_VARIANTS[role]}>{ROLE_LABELS[role]}</Badge>;
}
