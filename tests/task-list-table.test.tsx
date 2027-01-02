import * as React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TaskListTable } from "@/features/tasks/components/task-list-table";
import type { TaskItem } from "@/features/tasks/queries";

const mockUpdateOwnerFields = vi.fn<
  (input: unknown) => Promise<{ status: "success" | "error"; message?: string }>
>(async () => ({ status: "success" }));
const mockMoveTask = vi.fn<(input: unknown) => Promise<{ status: "success" }>>(async () => ({
  status: "success",
}));
const mockDeleteTask = vi.fn<
  (prev: unknown, formData: FormData) => Promise<{ status: "success"; message?: string }>
>(async () => ({ status: "success", message: "Task deleted." }));

vi.mock("next/navigation", () => ({
  usePathname: () => "/workspaces/11111111-1111-4111-8111-111111111111/tasks",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/features/tasks/actions", () => ({
  updateTaskOwnerFieldsAction: (input: unknown) => mockUpdateOwnerFields(input),
  moveTaskAction: (input: unknown) => mockMoveTask(input),
  updateTaskAction: vi.fn(async () => ({ status: "idle" })),
  deleteTaskAction: (prev: unknown, formData: FormData) => mockDeleteTask(prev, formData),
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
    expect(screen.queryByLabelText("Delete Frozen task")).not.toBeInTheDocument();
  });

  it("shows delete action with confirmation dialog for owners and hides it for viewers/other members", async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <TaskListTable
        workspaceId={WS_ID}
        currentUserId={OWNER_ID}
        userRole="owner"
        items={[makeTask("t1", "Task to remove")]}
        total={1}
        page={1}
        members={[{ userId: MEMBER_ID, displayName: "Asha" }]}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Delete Task to remove" }));
    expect(screen.getByText(/permanently deletes/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^delete task$/i }));

    await waitFor(() => {
      expect(mockDeleteTask).toHaveBeenCalledTimes(1);
    });
    const calledForm = mockDeleteTask.mock.calls[0]?.[1];
    expect(calledForm?.get("taskId")).toBe("t1");
    expect(calledForm?.get("workspaceId")).toBe(WS_ID);
    unmount();

    for (const role of ["member", "viewer"] as const) {
      const view = render(
        <TaskListTable
          workspaceId={WS_ID}
          currentUserId={MEMBER_ID}
          userRole={role}
          items={[makeTask("t1", "Other task", { createdBy: OWNER_ID })]}
          total={1}
          page={1}
          members={[{ userId: MEMBER_ID, displayName: "Asha" }]}
        />,
      );
      expect(screen.queryByRole("button", { name: "Delete Other task" })).not.toBeInTheDocument();
      view.unmount();
    }
  });

  it("tracks busy state and optimistic value per row without locking other rows", async () => {
    const user = userEvent.setup();
    let resolveFirst!: (val: { status: "success" }) => void;
    mockUpdateOwnerFields.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        }),
    );

    render(
      <TaskListTable
        workspaceId={WS_ID}
        currentUserId={OWNER_ID}
        userRole="owner"
        items={[
          makeTask("t1", "First task", { priority: "low" }),
          makeTask("t2", "Second task", { priority: "medium" }),
        ]}
        total={2}
        page={1}
        members={[{ userId: MEMBER_ID, displayName: "Asha" }]}
      />,
    );

    const firstSelect = screen.getByLabelText("Change priority for First task") as HTMLSelectElement;
    const secondSelect = screen.getByLabelText("Change priority for Second task") as HTMLSelectElement;

    await user.selectOptions(firstSelect, "urgent");
    expect(firstSelect.value).toBe("urgent");
    expect(firstSelect).toBeDisabled();
    expect(secondSelect).not.toBeDisabled();

    resolveFirst({ status: "success" });
    await waitFor(() => {
      expect(firstSelect).not.toBeDisabled();
    });
  });

  it("keeps project groups in deterministic alphabetical order and shows Add task links for active projects", () => {
    const { unmount } = render(
      <TaskListTable
        workspaceId={WS_ID}
        currentUserId={OWNER_ID}
        userRole="owner"
        items={[
          makeTask("t1", "Z task", { projectId: "p-z", projectName: "Zebra" }),
          makeTask("t2", "A task", { projectId: "p-a", projectName: "Alpha" }),
        ]}
        total={2}
        page={1}
        members={[]}
      />,
    );

    const projectLinks = screen
      .getAllByRole("link")
      .filter((el) => el.getAttribute("href")?.includes("/projects/"))
      .map((el) => el.textContent);
    expect(projectLinks).toEqual(["Alpha", "Zebra"]);

    const addLinks = screen.getAllByRole("link", { name: /add task/i });
    expect(addLinks.map((el) => el.getAttribute("href"))).toEqual([
      `/workspaces/${WS_ID}/tasks?project=p-a&newTask=1`,
      `/workspaces/${WS_ID}/tasks?project=p-z&newTask=1`,
    ]);
    unmount();

    render(
      <TaskListTable
        workspaceId={WS_ID}
        currentUserId={MEMBER_ID}
        userRole="viewer"
        items={[makeTask("t1", "Z task", { projectId: "p-z", projectName: "Zebra" })]}
        total={1}
        page={1}
        members={[]}
      />,
    );
    expect(screen.queryByRole("link", { name: /add task/i })).not.toBeInTheDocument();
  });
});
