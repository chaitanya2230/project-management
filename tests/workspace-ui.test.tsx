import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/features/workspaces/actions", () => ({
  updateMemberRoleAction: vi.fn().mockResolvedValue({ status: "idle" }),
  removeMemberAction: vi.fn().mockResolvedValue({ status: "idle" }),
  transferOwnershipAction: vi.fn().mockResolvedValue({ status: "idle" }),
  deleteWorkspaceAction: vi.fn().mockResolvedValue({ status: "idle" }),
  updateWorkspaceAction: vi.fn().mockResolvedValue({ status: "idle" }),
  createWorkspaceAction: vi.fn().mockResolvedValue({ status: "idle" }),
  switchWorkspaceAction: vi.fn(),
}));

vi.mock("@/features/invites/actions", () => ({
  createInviteAction: vi.fn().mockResolvedValue({ status: "idle" }),
  revokeInviteAction: vi.fn().mockResolvedValue({ status: "idle" }),
  acceptInviteAction: vi.fn().mockResolvedValue({ status: "idle" }),
}));

import { AcceptInviteCard } from "@/features/invites/components/accept-invite-card";
import { InviteManager } from "@/features/invites/components/invite-manager";
import { MemberManagement } from "@/features/workspaces/components/member-management";
import { DeleteWorkspaceForm } from "@/features/workspaces/components/workspace-settings-forms";

const WS_ID = "11111111-1111-4111-8111-111111111111";

describe("workspace & invite UI components", () => {
  it("renders member directory without emails and respects admin role options", () => {
    render(
      <MemberManagement
        workspaceId={WS_ID}
        actorRole="admin"
        members={[
          {
            userId: "u1",
            displayName: "Owner User",
            avatarUrl: null,
            role: "owner",
            joinedAt: "2026-12-30T00:00:00Z",
            isSelf: false,
          },
          {
            userId: "u2",
            displayName: "Admin Self",
            avatarUrl: null,
            role: "admin",
            joinedAt: "2026-12-30T00:00:00Z",
            isSelf: true,
          },
          {
            userId: "u3",
            displayName: "Member User",
            avatarUrl: null,
            role: "member",
            joinedAt: "2026-12-30T00:00:00Z",
            isSelf: false,
          },
        ]}
      />,
    );

    expect(screen.getByText("Owner User")).toBeInTheDocument();
    expect(screen.queryByText(/@/)).not.toBeInTheDocument();
    const roleSelect = screen.getByLabelText("Change role for Member User");
    expect(roleSelect).toHaveTextContent("Member");
    expect(roleSelect).toHaveTextContent("Viewer");
    expect(roleSelect).not.toHaveTextContent("Admin");
    expect(roleSelect).not.toHaveTextContent("Owner");
    expect(screen.queryByText("Transfer workspace ownership")).not.toBeInTheDocument();
  });

  it("restricts invite role options for admins and hides manager for viewers", () => {
    const { rerender } = render(
      <InviteManager workspaceId={WS_ID} actorRole="admin" invites={[]} />,
    );
    const select = screen.getByLabelText("Role for invited teammate");
    expect(select).toHaveTextContent("Member");
    expect(select).toHaveTextContent("Viewer");
    expect(select).not.toHaveTextContent("Admin");
    expect(select).not.toHaveTextContent("Owner");

    rerender(<InviteManager workspaceId={WS_ID} actorRole="viewer" invites={[]} />);
    expect(screen.queryByRole("button", { name: "Create invite link" })).not.toBeInTheDocument();
  });

  it("keeps delete workspace button disabled until exact name is typed", async () => {
    const user = userEvent.setup();
    render(<DeleteWorkspaceForm workspaceId={WS_ID} workspaceName="Core Team" />);

    const deleteBtn = screen.getByRole("button", { name: "Delete workspace" });
    expect(deleteBtn).toBeDisabled();

    await user.type(screen.getByPlaceholderText("Core Team"), "Core");
    expect(deleteBtn).toBeDisabled();

    await user.type(screen.getByPlaceholderText("Core Team"), " Team");
    expect(deleteBtn).toBeEnabled();
  });

  it("displays valid invite preview and safe expired error state", () => {
    const { rerender } = render(
      <AcceptInviteCard
        rawToken={"a".repeat(43)}
        preview={{
          status: "valid",
          workspaceName: "Alpha Team",
          invitedRole: "member",
          expiresAt: "2027-01-06T00:00:00Z",
        }}
      />,
    );
    expect(screen.getByText("Alpha Team")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Accept invitation & join" })).toBeInTheDocument();

    rerender(
      <AcceptInviteCard
        rawToken={"a".repeat(43)}
        preview={{
          status: "expired",
          workspaceName: null,
          invitedRole: null,
          expiresAt: null,
        }}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(/expired/i);
  });
});
