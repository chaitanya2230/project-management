import * as React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DiscussionDetailView } from "@/features/discussions/components/discussion-detail-view";
import { CreateProjectFromTemplateWizard } from "@/features/templates/components/create-project-from-template-wizard";
import { TemplateStructureEditor } from "@/features/templates/components/template-structure-editor";
import type { ProjectTemplateItem } from "@/features/templates/queries";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/features/discussions/actions", () => ({
  createDiscussionReplyAction: vi.fn(async () => ({ status: "idle" })),
  deleteDiscussionAction: vi.fn(async () => ({ status: "idle" })),
  deleteDiscussionReplyAction: vi.fn(async () => ({ status: "idle" })),
  moveDiscussionListAction: vi.fn(async () => ({ status: "idle" })),
  toggleDiscussionPinAction: vi.fn(async () => ({ status: "idle" })),
  updateDiscussionAction: vi.fn(async () => ({ status: "idle" })),
  updateDiscussionReplyAction: vi.fn(async () => ({ status: "idle" })),
}));

vi.mock("@/features/templates/actions", () => ({
  updateTemplateAction: vi.fn(async () => ({ status: "idle" })),
  createProjectFromTemplateAction: vi.fn(async () => ({ status: "idle" })),
}));

const WS_ID = "11111111-1111-4111-8111-111111111111";
const PROJECT_ID = "22222222-2222-4222-8222-222222222222";
const TPL_ID = "33333333-3333-4333-8333-333333333333";
const USER_ID = "44444444-4444-4444-8444-444444444444";
const OTHER_ID = "55555555-5555-4555-8555-555555555555";

function makeTemplate(): ProjectTemplateItem {
  return {
    id: TPL_ID,
    workspaceId: WS_ID,
    name: "QA Template",
    description: "Desc",
    category: "Software",
    visibility: "workspace",
    icon: null,
    color: "#0f6e6e",
    isSystem: false,
    slug: null,
    templateVersion: 1,
    isFeatured: false,
    tags: [],
    estimatedDuration: null,
    usageCount: 0,
    archivedAt: null,
    createdBy: USER_ID,
    creatorName: "Owner",
    createdAt: "2027-01-01T00:00:00Z",
    updatedAt: "2027-01-01T00:00:00Z",
    stats: {
      phaseCount: 0,
      taskListCount: 0,
      taskCount: 2,
      subtaskCount: 1,
      milestoneCount: 0,
      dependencyCount: 0,
      datedItemCount: 0,
      earliestDate: null,
      latestDate: null,
      maxOffsetDays: null,
    },
    payload: {
      version: 1,
      projectDescription: "Desc",
      enabledModules: { tasks: true, kanban: true, calendar: true, discussions: true },
      taskLists: [],
      milestones: [],
      dependencies: [],
      tasks: [
        {
          key: "t_parent",
          listKey: null,
          milestoneKey: null,
          parentKey: null,
          title: "Parent Task",
          description: null,
          status: "todo",
          priority: "medium",
          position: 1000,
          startDate: null,
          dueDate: null,
          assigneeId: null,
        },
        {
          key: "t_child",
          listKey: null,
          milestoneKey: null,
          parentKey: "t_parent",
          title: "Child Subtask",
          description: null,
          status: "todo",
          priority: "low",
          position: 2000,
          startDate: null,
          dueDate: null,
          assigneeId: null,
        },
      ],
    },
  };
}

describe("QA audit UI regression checks", () => {
  it("locks privacy controls when private discussion participants fail to load (BUG-001)", async () => {
    const user = userEvent.setup();
    render(
      <DiscussionDetailView
        workspaceId={WS_ID}
        projectId={PROJECT_ID}
        projectArchived={false}
        currentUserId={USER_ID}
        userRole="owner"
        lists={[]}
        members={[{ userId: OTHER_ID, displayName: "Bob" }]}
        detail={{
          discussion: {
            id: "66666666-6666-4666-8666-666666666666",
            workspaceId: WS_ID,
            projectId: PROJECT_ID,
            listId: null,
            listName: null,
            title: "Secret Plan",
            body: "Details",
            authorId: USER_ID,
            authorName: "Owner",
            isPinned: false,
            isPrivate: true,
            archivedAt: null,
            replyCount: 0,
            lastActivityAt: "2027-01-01T00:00:00Z",
            createdAt: "2027-01-01T00:00:00Z",
            updatedAt: "2027-01-01T00:00:00Z",
            isUnread: false,
          },
          participantIds: [],
          participants: [],
          replies: [],
          participantsLoadFailed: true,
          repliesLoadFailed: false,
        }}
      />,
    );

    expect(screen.getByText(/temporarily locked to avoid overwriting access/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /edit/i }));
    expect(screen.queryByRole("checkbox", { name: /private discussion/i })).not.toBeInTheDocument();
    expect(document.querySelector('input[name="isPrivate"]')).toBeNull();
  });

  it("shows inline validation errors and detects circular dependencies in TemplateStructureEditor (BUG-006)", async () => {
    const user = userEvent.setup();
    render(
      <TemplateStructureEditor workspaceId={WS_ID} template={makeTemplate()} isCreator={true} />,
    );

    await user.click(screen.getByRole("button", { name: /add list/i }));
    expect(screen.getByText(/enter a task list name/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /add task/i }));
    expect(screen.getByText(/enter a task title/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText("Title"), "Bad Dates Task");
    await user.type(screen.getByLabelText(/start date/i), "2027-05-10");
    await user.type(screen.getByLabelText(/due date/i), "2027-05-01");
    await user.click(screen.getByRole("button", { name: /add task/i }));
    expect(screen.getByText(/start date cannot be after due date/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /add milestone/i }));
    expect(screen.getByText(/enter a milestone title/i)).toBeInTheDocument();

    // Link Parent -> Child, then attempt Child -> Parent (cycle)
    await user.selectOptions(screen.getByLabelText("Predecessor task"), "t_parent");
    await user.selectOptions(screen.getByLabelText("Successor task"), "t_child");
    await user.click(screen.getByRole("button", { name: /^link$/i }));

    await user.selectOptions(screen.getByLabelText("Predecessor task"), "t_child");
    await user.selectOptions(screen.getByLabelText("Successor task"), "t_parent");
    await user.click(screen.getByRole("button", { name: /^link$/i }));
    expect(screen.getByText(/circular dependencies are not allowed/i)).toBeInTheDocument();
  });

  it("unchecks descendant subtasks when a parent task is unchecked in the wizard (BUG-009)", async () => {
    const user = userEvent.setup();
    render(
      <CreateProjectFromTemplateWizard
        workspaceId={WS_ID}
        workspaceName="Alpha"
        template={makeTemplate()}
        members={[]}
      />,
    );

    await user.click(screen.getByRole("button", { name: /next/i }));
    const parentCb = screen.getByRole("checkbox", { name: /parent task/i });
    const childCb = screen.getByRole("checkbox", { name: /child subtask/i });
    expect(parentCb).toBeChecked();
    expect(childCb).toBeChecked();

    await user.click(parentCb);
    expect(parentCb).not.toBeChecked();
    expect(childCb).not.toBeChecked();
  });
});
