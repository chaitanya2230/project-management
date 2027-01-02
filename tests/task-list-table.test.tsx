import * as React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TaskListTable } from "@/features/tasks/components/task-list-table";
import type { TaskItem } from "@/features/tasks/queries";

const mockUpdateOwnerFields = vi.fn<
  (input: unknown) => Promise<{ status: "success" }>
>(async () => ({ status: "success" }));
const mockMoveTask = vi.fn<(input: unknown) => Promise<{ status: "success" }>>(async () => ({
  status: "success",
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/workspaces/11111111-1111-4111-8111-111111111111/tasks",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/features/tasks/actions", () => ({
  updateTaskOwnerFieldsAction: (input: unknown) => mockUpdateOwnerFields(input),
  moveTaskAction: (input: unknown) => mockMoveTask(input),
  updateTaskAction: vi.fn(async () => ({ status: "idle" })),
  deleteTaskAction: vi.fn(async () => ({ status: "idle" })),
}));

const WS_ID = "11111111-1111-4111-8111-111111111111";
const PROJECT_ID = "22222222-2222-4222-8222-222222222222";
const OWNER_ID = "44444444-4444-4444-8444-444444444444";
const MEMBER_ID = "55555555-5555-4555-8555-555555555555";

function makeTask(id: string, title: string, overrides?: Partial<TaskItem>): TaskItem {
  return {
    id,
    workspaceId: WS_ID,
    projectId: PROJECT_ID,
    projectName: "HARVIK MARKETING",
    projectStatus: "active",
    title,
    description: null,
    status: "todo",
    priority: "high",
    position: 1000,
    assigneeId: null,
    assigneeName: null,
    dueDate: "2027-01-10",
    createdBy: OWNER_ID,
    createdAt: "2027-01-01T00:00:00Z",
    updatedAt: "2027-01-01T00:00:00Z",
    ...overrides,
  };
}

describe("TaskListTable grouped project layout and owner-only inline editing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("removes the repeating Project column and shows the project name once as a section header", () => {
    render(
      <TaskListTable
        workspaceId={WS_ID}
        currentUserId={OWNER_ID}
        userRole="owner"
        items={[
          makeTask("t1", "Define campaign objectives"),
          makeTask("t2", "Identify target audience"),
          makeTask("t3", "Analyze competitors"),
        ]}
        total={3}
        page={1}
        members={[{ userId: MEMBER_ID, displayName: "Asha" }]}
      />,
    );

    expect(screen.queryByRole("columnheader", { name: /^project$/i })).not.toBeInTheDocument();
    expect(screen.getAllByText("HARVIK MARKETING")).toHaveLength(1);
    expect(screen.getByText("3 tasks")).toBeInTheDocument();
  });

  it("allows owners to edit priority, assignee, and due date inline", async () => {
    const user = userEvent.setup();
    render(
      <TaskListTable
        workspaceId={WS_ID}
        currentUserId={OWNER_ID}
        userRole="owner"
        items={[makeTask("t1", "Define campaign objectives")]}
        total={1}
        page={1}
        members={[{ userId: MEMBER_ID, displayName: "Asha" }]}
      />,
    );

    await user.selectOptions(
      screen.getByLabelText("Change priority for Define campaign objectives"),
      "urgent",
    );
    expect(mockUpdateOwnerFields).toHaveBeenCalledWith({
      workspaceId: WS_ID,
      taskId: "t1",
      priority: "urgent",
    });

    await user.selectOptions(
      screen.getByLabelText("Assign Define campaign objectives"),
      MEMBER_ID,
    );
    expect(mockUpdateOwnerFields).toHaveBeenCalledWith({
      workspaceId: WS_ID,
      taskId: "t1",
      assigneeId: MEMBER_ID,
    });

    fireEvent.change(
      screen.getByLabelText("Change due date for Define campaign objectives"),
      { target: { value: "2027-02-15" } },
    );
    await waitFor(() => {
      expect(mockUpdateOwnerFields).toHaveBeenCalledWith({
        workspaceId: WS_ID,
        taskId: "t1",
        dueDate: "2027-02-15",
      });
    });
  });

  it("keeps priority, assignee, and due date read-only for admin, member, and viewer", () => {
    for (const role of ["admin", "member", "viewer"] as const) {
      const { unmount } = render(
        <TaskListTable
          workspaceId={WS_ID}
          currentUserId={MEMBER_ID}
          userRole={role}
          items={[makeTask("t1", "Define campaign objectives", { assigneeName: "Asha", assigneeId: MEMBER_ID })]}
          total={1}
          page={1}
          members={[{ userId: MEMBER_ID, displayName: "Asha" }]}
        />,
      );

      expect(
        screen.queryByLabelText("Change priority for Define campaign objectives"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByLabelText("Assign Define campaign objectives"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByLabelText("Change due date for Define campaign objectives"),
      ).not.toBeInTheDocument();
      expect(screen.getByText("High")).toBeInTheDocument();
      expect(screen.getByText("Asha")).toBeInTheDocument();
      expect(screen.getByText("2027-01-10")).toBeInTheDocument();
      unmount();
    }
  });

  it("keeps inline owner controls read-only on archived projects", () => {
    render(
      <TaskListTable
        workspaceId={WS_ID}
        currentUserId={OWNER_ID}
        userRole="owner"
        items={[makeTask("t1", "Frozen task", { projectStatus: "archived" })]}
        total={1}
        page={1}
        members={[{ userId: MEMBER_ID, displayName: "Asha" }]}
      />,
    );

    expect(screen.queryByLabelText("Change priority for Frozen task")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Assign Frozen task")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Change due date for Frozen task")).not.toBeInTheDocument();
  });
});
