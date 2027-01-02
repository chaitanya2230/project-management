import * as React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BUILT_IN_PROJECT_TEMPLATES } from "@/features/templates/built-in-templates";
import { TemplatesDashboard } from "@/features/templates/components/templates-dashboard";
import type { ProjectTemplateItem } from "@/features/templates/queries";
import { getTemplateStats } from "@/features/templates/utils";
import { canDeleteTemplate, canEditTemplate, canUseTemplate } from "@/lib/auth/permissions";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/features/templates/actions", () => ({
  createBlankTemplateAction: vi.fn(async () => ({ status: "idle" })),
  createTemplateFromProjectAction: vi.fn(async () => ({ status: "idle" })),
  deleteTemplateAction: vi.fn(async () => ({ status: "idle" })),
  duplicateTemplateAction: vi.fn(async () => ({ status: "idle" })),
  setTemplateArchivedAction: vi.fn(async () => ({ status: "idle" })),
}));

const WS_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";

function makeSystemItems(): ProjectTemplateItem[] {
  return BUILT_IN_PROJECT_TEMPLATES.map((tpl, idx) => ({
    id: `00000000-0000-4000-8000-00000000000${idx + 1}`,
    workspaceId: null,
    name: tpl.name,
    description: tpl.description,
    category: tpl.category,
    visibility: "workspace",
    icon: tpl.icon,
    color: tpl.color,
    isSystem: true,
    slug: tpl.slug,
    templateVersion: tpl.templateVersion,
    isFeatured: tpl.isFeatured,
    tags: tpl.tags,
    estimatedDuration: tpl.estimatedDuration,
    usageCount: idx,
    archivedAt: null,
    payload: tpl.payload,
    stats: getTemplateStats(tpl.payload),
    createdBy: null,
    creatorName: "TeamBoard",
    createdAt: "2027-01-01T00:00:00.000Z",
    updatedAt: "2027-01-01T00:00:00.000Z",
  }));
}

describe("Milestone 2 — Template Library UI & system template guards", () => {
  it("prevents editing or deleting system templates even for workspace owners", () => {
    expect(
      canEditTemplate({
        actorRole: "owner",
        actorUserId: USER_ID,
        templateCreatedBy: null,
        visibility: "workspace",
        isSystem: true,
      }),
    ).toBe(false);
    expect(
      canDeleteTemplate({
        actorRole: "owner",
        actorUserId: USER_ID,
        templateCreatedBy: null,
        visibility: "workspace",
        isSystem: true,
      }),
    ).toBe(false);
    expect(
      canUseTemplate({
        actorRole: "member",
        actorUserId: USER_ID,
        templateCreatedBy: null,
        visibility: "workspace",
        isArchived: false,
        isSystem: true,
      }),
    ).toBe(true);
    expect(
      canUseTemplate({
        actorRole: "viewer",
        actorUserId: USER_ID,
        templateCreatedBy: null,
        visibility: "workspace",
        isArchived: false,
        isSystem: true,
      }),
    ).toBe(false);
  });

  it("renders all five built-in templates with read-only controls, search, category filter, and rich preview", async () => {
    const user = userEvent.setup();
    render(
      <TemplatesDashboard
        workspaceId={WS_ID}
        currentUserId={USER_ID}
        userRole="owner"
        templates={makeSystemItems()}
        projects={[]}
      />,
    );

    expect(screen.getByRole("tab", { name: /Built-in \(5\)/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByText("General Project Management")).toBeInTheDocument();
    expect(screen.getByText("Software Product Development")).toBeInTheDocument();
    expect(screen.getByText("Website Design and Launch")).toBeInTheDocument();
    expect(screen.getByText("Digital Marketing Campaign")).toBeInTheDocument();
    expect(screen.getByText("Event Planning and Management")).toBeInTheDocument();

    // System templates must never expose Edit / Archive / Delete buttons even to owner
    expect(screen.queryByRole("link", { name: /^Edit /i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Delete /i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Archive /i })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Duplicate /i })).toHaveLength(5);
    expect(screen.getAllByRole("link", { name: /Use Template/i })).toHaveLength(5);

    // Search by tag
    await user.type(screen.getByLabelText(/search templates/i), "seo");
    expect(screen.getByText("Website Design and Launch")).toBeInTheDocument();
    expect(screen.queryByText("Digital Marketing Campaign")).not.toBeInTheDocument();

    // Open full preview
    await user.click(screen.getByRole("button", { name: /preview/i }));
    expect(screen.getByText("Objectives")).toBeInTheDocument();
    expect(screen.getByText("Recommended team roles")).toBeInTheDocument();
    expect(screen.getByText("Suitable for")).toBeInTheDocument();
    expect(screen.getByText(/Project Phases \(6\)/i)).toBeInTheDocument();
    expect(screen.getByText("Completion criteria")).toBeInTheDocument();
    expect(screen.getByText("Recommended workflow")).toBeInTheDocument();
    expect(screen.getByText(/Relative schedule:/i)).toBeInTheDocument();
  });

  it("filters built-in templates by category", async () => {
    const user = userEvent.setup();
    render(
      <TemplatesDashboard
        workspaceId={WS_ID}
        currentUserId={USER_ID}
        userRole="member"
        templates={makeSystemItems()}
        projects={[]}
      />,
    );

    await user.selectOptions(screen.getByLabelText(/filter by category/i), "Marketing");
    expect(screen.getByText("Digital Marketing Campaign")).toBeInTheDocument();
    expect(screen.queryByText("Software Product Development")).not.toBeInTheDocument();
  });
});
