import type {
  TemplateDependency,
  TemplateMilestone,
  TemplatePayload,
  TemplatePhase,
  TemplateTask,
  TemplateTaskList,
} from "@/features/templates/schemas";
import type { TaskPriority } from "@/types/domain";

export type BuiltInTemplateIcon =
  | "folder-kanban"
  | "code-2"
  | "globe"
  | "megaphone"
  | "calendar-check-2";

export interface BuiltInTemplateDefinition {
  slug: string;
  name: string;
  description: string;
  category: string;
  icon: BuiltInTemplateIcon;
  color: string;
  estimatedDuration: string;
  tags: string[];
  isFeatured: true;
  isSystem: true;
  visibility: "workspace";
  templateVersion: 1;
  payload: TemplatePayload;
}

interface RawTaskSpec {
  title: string;
  description: string;
  priority?: TaskPriority;
  startOffsetDays: number;
  dueOffsetDays: number;
  subtasks?: Array<{
    title: string;
    description: string;
    priority?: TaskPriority;
    startOffsetDays?: number;
    dueOffsetDays?: number;
  }>;
}

interface RawPhaseSpec {
  title: string;
  description: string;
  listName: string;
  milestoneTitle: string;
  milestoneDescription: string;
  milestoneOffsetDays: number;
  tasks: RawTaskSpec[];
}

interface RawTemplateSpec {
  slug: string;
  name: string;
  description: string;
  category: string;
  icon: BuiltInTemplateIcon;
  color: string;
  estimatedDuration: string;
  tags: string[];
  suitableProjectTypes: string[];
  recommendedRoles: string[];
  objectives: string[];
  completionCriteria: string[];
  recommendedWorkflow: string;
  phases: RawPhaseSpec[];
  /** Extra intra-phase links as [phaseIndex, predTaskIndex, succTaskIndex] (0-based). */
  extraDeps?: Array<[number, number, number]>;
}

function buildTemplate(spec: RawTemplateSpec): BuiltInTemplateDefinition {
  const phases: TemplatePhase[] = [];
  const taskLists: TemplateTaskList[] = [];
  const milestones: TemplateMilestone[] = [];
  const tasks: TemplateTask[] = [];
  const dependencies: TemplateDependency[] = [];

  const phaseRootTaskKeys: string[][] = [];
  const prefix = spec.slug.replace(/[^a-z0-9]/g, "").slice(0, 8);
  let taskPosition = 1000;

  spec.phases.forEach((phaseSpec, phaseIdx) => {
    const phaseNum = phaseIdx + 1;
    const phaseKey = `${prefix}_phase_${phaseNum}`;
    const listKey = `${prefix}_list_${phaseNum}`;
    const milestoneKey = `${prefix}_ms_${phaseNum}`;

    phases.push({
      key: phaseKey,
      order: phaseNum,
      title: phaseSpec.title,
      description: phaseSpec.description,
      taskListKey: listKey,
      milestoneKey,
    });

    taskLists.push({
      key: listKey,
      name: phaseSpec.listName,
      description: phaseSpec.description,
      position: phaseNum * 1000,
    });

    milestones.push({
      key: milestoneKey,
      title: phaseSpec.milestoneTitle,
      description: phaseSpec.milestoneDescription,
      dueDate: null,
      dueOffsetDays: phaseSpec.milestoneOffsetDays,
    });

    const currentRootKeys: string[] = [];

    phaseSpec.tasks.forEach((tSpec, taskIdx) => {
      const taskKey = `${prefix}_p${phaseNum}_t${taskIdx + 1}`;
      currentRootKeys.push(taskKey);

      tasks.push({
        key: taskKey,
        listKey,
        milestoneKey,
        parentKey: null,
        title: tSpec.title,
        description: tSpec.description,
        status: "todo",
        priority: tSpec.priority ?? "medium",
        position: taskPosition,
        startDate: null,
        dueDate: null,
        startOffsetDays: tSpec.startOffsetDays,
        dueOffsetDays: tSpec.dueOffsetDays,
        assigneeId: null,
      });
      taskPosition += 1000;

      (tSpec.subtasks ?? []).forEach((stSpec, subIdx) => {
        const subKey = `${taskKey}_s${subIdx + 1}`;
        tasks.push({
          key: subKey,
          listKey,
          milestoneKey,
          parentKey: taskKey,
          title: stSpec.title,
          description: stSpec.description,
          status: "todo",
          priority: stSpec.priority ?? tSpec.priority ?? "medium",
          position: taskPosition,
          startDate: null,
          dueDate: null,
          startOffsetDays: stSpec.startOffsetDays ?? tSpec.startOffsetDays,
          dueOffsetDays: stSpec.dueOffsetDays ?? tSpec.dueOffsetDays,
          assigneeId: null,
        });
        taskPosition += 1000;
      });
    });

    phaseRootTaskKeys.push(currentRootKeys);

    // Phase-gate finish-to-start dependency: final task of previous phase unlocks first task here.
    if (phaseIdx > 0) {
      const prevKeys = phaseRootTaskKeys[phaseIdx - 1] ?? [];
      const prevGate = prevKeys[prevKeys.length - 1];
      const nextEntry = currentRootKeys[0];
      if (prevGate && nextEntry) {
        dependencies.push({ predecessorKey: prevGate, successorKey: nextEntry });
      }
    }
  });

  // Add curated intra-phase dependencies (strictly forward by task index to avoid cycles).
  for (const [pIdx, predIdx, succIdx] of spec.extraDeps ?? []) {
    const pKeys = phaseRootTaskKeys[pIdx];
    if (!pKeys || predIdx >= succIdx) continue;
    const predKey = pKeys[predIdx];
    const succKey = pKeys[succIdx];
    if (!predKey || !succKey) continue;
    if (!dependencies.some((d) => d.predecessorKey === predKey && d.successorKey === succKey)) {
      dependencies.push({ predecessorKey: predKey, successorKey: succKey });
    }
  }

  return {
    slug: spec.slug,
    name: spec.name,
    description: spec.description,
    category: spec.category,
    icon: spec.icon,
    color: spec.color,
    estimatedDuration: spec.estimatedDuration,
    tags: spec.tags,
    isFeatured: true,
    isSystem: true,
    visibility: "workspace",
    templateVersion: 1,
    payload: {
      version: 1,
      projectDescription: spec.description,
      enabledModules: {
        tasks: true,
        kanban: true,
        calendar: true,
        discussions: true,
      },
      suitableProjectTypes: spec.suitableProjectTypes,
      estimatedDuration: spec.estimatedDuration,
      recommendedRoles: spec.recommendedRoles,
      objectives: spec.objectives,
      completionCriteria: spec.completionCriteria,
      recommendedWorkflow: spec.recommendedWorkflow,
      phases,
      taskLists,
      tasks,
      milestones,
      dependencies,
    },
  };
}

export const BUILT_IN_PROJECT_TEMPLATES: readonly BuiltInTemplateDefinition[] = [
  // 1. GENERAL PROJECT MANAGEMENT
  buildTemplate({
    slug: "general-project-management",
    name: "General Project Management",
    description:
      "A reusable end-to-end project structure covering initiation, planning, execution, monitoring, and closure for business, academic, and internal initiatives.",
    category: "General Management",
    icon: "folder-kanban",
    color: "#0f6e6e",
    estimatedDuration: "8–12 weeks",
    tags: ["general", "pmo", "business", "academic", "internal", "lifecycle"],
    suitableProjectTypes: [
      "Internal business initiatives",
      "Cross-functional operations projects",
      "Academic capstone and research projects",
      "Process improvement programs",
    ],
    recommendedRoles: [
      "Project Sponsor",
      "Project Manager",
      "Team Lead",
      "Subject Matter Experts",
      "QA / Reviewer",
    ],
    objectives: [
      "Establish clear scope, measurable objectives, and stakeholder alignment before execution begins.",
      "Maintain schedule discipline, resource visibility, and proactive risk control.",
      "Deliver agreed outcomes on quality and capture lessons learned at project closure.",
    ],
    completionCriteria: [
      "All approved deliverables are verified and formally accepted by stakeholders.",
      "Outstanding issues and pending handover tasks are resolved or transitioned.",
      "Lessons learned and closure documentation are archived for future reference.",
    ],
    recommendedWorkflow:
      "Progress sequentially through the five lifecycle phases, using each phase milestone as a gate review before starting the next phase's work. Use Discussions for stakeholder decisions and Calendar to monitor milestone gates.",
    extraDeps: [
      [0, 4, 6],
      [1, 0, 1],
      [1, 2, 9],
      [2, 0, 1],
      [2, 3, 4],
      [4, 0, 1],
    ],
    phases: [
      {
        title: "Phase 1: Project Initiation",
        description: "Align sponsors and stakeholders on purpose, scope, risks, and approval.",
        listName: "Project Foundation",
        milestoneTitle: "Project Approved",
        milestoneDescription: "Project charter signed off and authorized to move into planning.",
        milestoneOffsetDays: 10,
        tasks: [
          {
            title: "Define the project idea.",
            description: "Draft a concise summary describing what the project aims to deliver.",
            priority: "high",
            startOffsetDays: 0,
            dueOffsetDays: 1,
          },
          {
            title: "Identify the problem or opportunity.",
            description: "Document the business need, pain point, or strategic value driving the work.",
            priority: "high",
            startOffsetDays: 1,
            dueOffsetDays: 2,
          },
          {
            title: "Define project objectives.",
            description: "Write SMART objectives with measurable targets and success indicators.",
            priority: "high",
            startOffsetDays: 2,
            dueOffsetDays: 3,
          },
          {
            title: "Identify key stakeholders.",
            description: "List sponsors, approvers, contributors, and impacted teams with influence levels.",
            priority: "medium",
            startOffsetDays: 2,
            dueOffsetDays: 4,
          },
          {
            title: "Define project scope.",
            description: "Clarify included deliverables, explicit exclusions, assumptions, and constraints.",
            priority: "high",
            startOffsetDays: 3,
            dueOffsetDays: 6,
          },
          {
            title: "Identify initial project risks.",
            description: "Capture early technical, schedule, budget, and dependency risks in a starter log.",
            priority: "medium",
            startOffsetDays: 5,
            dueOffsetDays: 7,
          },
          {
            title: "Prepare project charter.",
            description: "Consolidate idea, objectives, scope, stakeholders, and high-level milestones.",
            priority: "high",
            startOffsetDays: 6,
            dueOffsetDays: 9,
            subtasks: [
              {
                title: "Draft executive summary and success metrics",
                description: "Keep the summary readable in one page for sponsor review.",
                startOffsetDays: 6,
                dueOffsetDays: 8,
              },
              {
                title: "Attach initial budget and resource estimates",
                description: "Outline rough effort ranges and key role needs.",
                startOffsetDays: 7,
                dueOffsetDays: 9,
              },
            ],
          },
          {
            title: "Obtain project approval.",
            description: "Review the charter with sponsors and record formal go-ahead confirmation.",
            priority: "urgent",
            startOffsetDays: 9,
            dueOffsetDays: 10,
          },
        ],
      },
      {
        title: "Phase 2: Project Planning",
        description: "Turn approved scope into an actionable schedule, roles, and risk plan.",
        listName: "Planning and Organization",
        milestoneTitle: "Project Plan Approved",
        milestoneDescription: "Baseline schedule, dependencies, and governance plan approved.",
        milestoneOffsetDays: 24,
        tasks: [
          {
            title: "Identify project deliverables.",
            description: "Enumerate concrete outputs expected at each phase and closure.",
            priority: "high",
            startOffsetDays: 11,
            dueOffsetDays: 12,
          },
          {
            title: "Break deliverables into smaller tasks.",
            description: "Decompose deliverables into manageable, trackable work packages.",
            priority: "high",
            startOffsetDays: 12,
            dueOffsetDays: 15,
            subtasks: [
              {
                title: "Define acceptance criteria for each deliverable",
                description: "Clarify what complete looks like before work starts.",
                startOffsetDays: 13,
                dueOffsetDays: 15,
              },
            ],
          },
          {
            title: "Create project timeline.",
            description: "Sequence tasks and milestones onto the project calendar.",
            priority: "high",
            startOffsetDays: 15,
            dueOffsetDays: 18,
          },
          {
            title: "Assign task owners.",
            description: "Identify accountable roles and assign tasks once team members join the workspace.",
            priority: "medium",
            startOffsetDays: 16,
            dueOffsetDays: 18,
          },
          {
            title: "Estimate task durations.",
            description: "Apply realistic effort and duration estimates including review buffers.",
            priority: "medium",
            startOffsetDays: 15,
            dueOffsetDays: 17,
          },
          {
            title: "Identify task dependencies.",
            description: "Map finish-to-start blockers and cross-team handoffs.",
            priority: "high",
            startOffsetDays: 17,
            dueOffsetDays: 19,
          },
          {
            title: "Allocate resources.",
            description: "Confirm availability of people, tools, environments, and budget.",
            priority: "medium",
            startOffsetDays: 18,
            dueOffsetDays: 20,
          },
          {
            title: "Prepare communication plan.",
            description: "Define check-in cadence, reporting format, and stakeholder channels.",
            priority: "medium",
            startOffsetDays: 19,
            dueOffsetDays: 21,
            subtasks: [
              {
                title: "Set weekly status update cadence",
                description: "Agree on update day, owner, and escalation threshold.",
                startOffsetDays: 19,
                dueOffsetDays: 21,
              },
            ],
          },
          {
            title: "Create risk management plan.",
            description: "Assign likelihood, impact, mitigation, and owner to each key risk.",
            priority: "high",
            startOffsetDays: 19,
            dueOffsetDays: 22,
          },
          {
            title: "Approve the project schedule.",
            description: "Walk through baseline dates, budget, and risks to obtain final plan sign-off.",
            priority: "urgent",
            startOffsetDays: 23,
            dueOffsetDays: 24,
          },
        ],
      },
      {
        title: "Phase 3: Execution",
        description: "Coordinate delivery, execute tasks, review outputs, and record decisions.",
        listName: "Project Implementation",
        milestoneTitle: "Main Deliverables Completed",
        milestoneDescription: "Primary project deliverables built, reviewed, and ready for QA.",
        milestoneOffsetDays: 50,
        tasks: [
          {
            title: "Conduct project kickoff meeting.",
            description: "Align the full team on goals, timeline, working norms, and immediate priorities.",
            priority: "high",
            startOffsetDays: 25,
            dueOffsetDays: 26,
          },
          {
            title: "Start planned activities.",
            description: "Initiate scheduled workstreams and verify teams have required inputs.",
            priority: "high",
            startOffsetDays: 26,
            dueOffsetDays: 29,
          },
          {
            title: "Assign and distribute responsibilities.",
            description: "Balance workload across contributors and confirm ownership on the board.",
            priority: "medium",
            startOffsetDays: 26,
            dueOffsetDays: 28,
          },
          {
            title: "Complete initial deliverables.",
            description: "Deliver first-wave milestones and tangible outputs for early feedback.",
            priority: "high",
            startOffsetDays: 29,
            dueOffsetDays: 42,
            subtasks: [
              {
                title: "Share mid-execution draft for early stakeholder input",
                description: "Prevent late rework by confirming direction halfway through.",
                startOffsetDays: 34,
                dueOffsetDays: 37,
              },
            ],
          },
          {
            title: "Review completed work.",
            description: "Inspect outputs against agreed scope and quality standards.",
            priority: "high",
            startOffsetDays: 42,
            dueOffsetDays: 46,
          },
          {
            title: "Resolve implementation issues.",
            description: "Triage blockers, apply corrective steps, and escalate risks early.",
            priority: "high",
            startOffsetDays: 35,
            dueOffsetDays: 48,
          },
          {
            title: "Update task progress.",
            description: "Keep task statuses, dates, and Kanban columns current throughout execution.",
            priority: "medium",
            startOffsetDays: 27,
            dueOffsetDays: 49,
          },
          {
            title: "Record important project decisions.",
            description: "Document key trade-offs and approvals inside project Discussions.",
            priority: "medium",
            startOffsetDays: 27,
            dueOffsetDays: 50,
          },
        ],
      },
      {
        title: "Phase 4: Monitoring and Control",
        description: "Track schedule, quality, risks, and approved scope changes.",
        listName: "Progress and Quality",
        milestoneTitle: "Final Review Completed",
        milestoneDescription: "Quality, schedule, and stakeholder review complete prior to closure.",
        milestoneOffsetDays: 60,
        tasks: [
          {
            title: "Review project progress.",
            description: "Compare actual completion rates against baseline milestone dates.",
            priority: "high",
            startOffsetDays: 51,
            dueOffsetDays: 53,
          },
          {
            title: "Monitor overdue tasks.",
            description: "Identify slipped tasks, clear bottlenecks, and adjust due dates where approved.",
            priority: "high",
            startOffsetDays: 51,
            dueOffsetDays: 54,
          },
          {
            title: "Review project risks.",
            description: "Re-score active risks and confirm mitigation actions are effective.",
            priority: "medium",
            startOffsetDays: 52,
            dueOffsetDays: 55,
          },
          {
            title: "Track outstanding issues.",
            description: "Maintain a prioritized issue list with owners and target resolution dates.",
            priority: "high",
            startOffsetDays: 52,
            dueOffsetDays: 56,
          },
          {
            title: "Verify deliverable quality.",
            description: "Validate deliverables against acceptance criteria and checklist standards.",
            priority: "high",
            startOffsetDays: 54,
            dueOffsetDays: 58,
            subtasks: [
              {
                title: "Log and re-test any quality defects",
                description: "Confirm every defect is resolved before sign-off.",
                startOffsetDays: 55,
                dueOffsetDays: 58,
              },
            ],
          },
          {
            title: "Review timeline deviations.",
            description: "Analyze schedule variance and determine recovery options if needed.",
            priority: "medium",
            startOffsetDays: 54,
            dueOffsetDays: 57,
          },
          {
            title: "Communicate status to stakeholders.",
            description: "Publish concise progress, risk, and milestone status summary.",
            priority: "medium",
            startOffsetDays: 56,
            dueOffsetDays: 58,
          },
          {
            title: "Approve required project changes.",
            description: "Document and sign off any scope, timeline, or budget adjustments.",
            priority: "high",
            startOffsetDays: 58,
            dueOffsetDays: 60,
          },
        ],
      },
      {
        title: "Phase 5: Project Closure",
        description: "Verify acceptance, document outcomes, archive records, and close cleanly.",
        listName: "Closure Activities",
        milestoneTitle: "Project Closed",
        milestoneDescription: "Formal acceptance obtained, retrospective captured, project closed.",
        milestoneOffsetDays: 70,
        tasks: [
          {
            title: "Verify all deliverables.",
            description: "Confirm every promised item is complete and accounted for.",
            priority: "high",
            startOffsetDays: 61,
            dueOffsetDays: 62,
          },
          {
            title: "Obtain stakeholder acceptance.",
            description: "Collect written approval confirming deliverables meet expectations.",
            priority: "urgent",
            startOffsetDays: 62,
            dueOffsetDays: 64,
          },
          {
            title: "Complete pending activities.",
            description: "Close remaining minor tasks or formally hand them off to operations.",
            priority: "medium",
            startOffsetDays: 62,
            dueOffsetDays: 65,
          },
          {
            title: "Document project outcomes.",
            description: "Summarize final metrics compared against original project objectives.",
            priority: "medium",
            startOffsetDays: 64,
            dueOffsetDays: 67,
          },
          {
            title: "Record lessons learned.",
            description: "Capture what went well, bottlenecks, and recommendations for future teams.",
            priority: "medium",
            startOffsetDays: 65,
            dueOffsetDays: 68,
            subtasks: [
              {
                title: "Gather team retrospective notes",
                description: "Collect candid feedback from contributors before wrap-up.",
                startOffsetDays: 65,
                dueOffsetDays: 67,
              },
            ],
          },
          {
            title: "Archive important documents.",
            description: "Organize final files, sign-offs, and decisions in the agreed repository.",
            priority: "low",
            startOffsetDays: 67,
            dueOffsetDays: 68,
          },
          {
            title: "Conduct closure meeting.",
            description: "Hold final wrap-up review with stakeholders to celebrate outcomes.",
            priority: "medium",
            startOffsetDays: 68,
            dueOffsetDays: 69,
          },
          {
            title: "Mark project as completed.",
            description: "Confirm all tasks are closed and archive the project when appropriate.",
            priority: "high",
            startOffsetDays: 69,
            dueOffsetDays: 70,
          },
        ],
      },
    ],
  }),

  // 2. SOFTWARE PRODUCT DEVELOPMENT
  buildTemplate({
    slug: "software-product-development",
    name: "Software Product Development",
    description:
      "Structured software delivery lifecycle covering product discovery, architecture, development, QA, production launch, and post-launch improvement.",
    category: "Software Development / Technology",
    icon: "code-2",
    color: "#2563eb",
    estimatedDuration: "12–16 weeks",
    tags: ["software", "saas", "engineering", "mvp", "qa", "launch"],
    suitableProjectTypes: [
      "SaaS web applications",
      "Mobile applications",
      "Internal engineering tools",
      "API and platform MVP releases",
    ],
    recommendedRoles: [
      "Product Manager",
      "Software Architect / Tech Lead",
      "Frontend Engineer",
      "Backend Engineer",
      "UI/UX Designer",
      "QA Engineer",
      "DevOps Engineer",
    ],
    objectives: [
      "Validate user problems and freeze an achievable MVP specification before writing code.",
      "Design secure, scalable architecture with clear APIs, database schemas, and auth boundaries.",
      "Ship a tested, monitored production release and establish an iterative improvement loop.",
    ],
    completionCriteria: [
      "All MVP features pass unit, integration, API, E2E, responsive, and security checks.",
      "Production deployment succeeds with migrations, environment variables, and monitoring verified.",
      "Release notes, documentation, and the next iteration backlog are published.",
    ],
    recommendedWorkflow:
      "Move work through Discovery → Architecture → Development → QA → Release → Post-Launch. Keep technical decisions in Discussions, track sprints on Kanban, and validate milestone gates on Calendar.",
    extraDeps: [
      [0, 6, 8],
      [1, 1, 2],
      [1, 2, 3],
      [2, 0, 2],
      [2, 3, 4],
      [2, 4, 6],
      [3, 0, 4],
      [3, 8, 9],
      [4, 2, 5],
      [4, 5, 6],
    ],
    phases: [
      {
        title: "Phase 1: Discovery and Requirements",
        description: "Validate user needs, analyze competitors, and define MVP requirements.",
        listName: "Product Discovery",
        milestoneTitle: "Requirements Approved",
        milestoneDescription: "PRD and MVP scope reviewed and approved by product stakeholders.",
        milestoneOffsetDays: 14,
        tasks: [
          {
            title: "Define the product vision.",
            description: "Articulate the long-term purpose, target outcome, and differentiators.",
            priority: "high",
            startOffsetDays: 0,
            dueOffsetDays: 2,
          },
          {
            title: "Identify target users.",
            description: "Segment primary and secondary user groups by role and context.",
            priority: "high",
            startOffsetDays: 1,
            dueOffsetDays: 3,
          },
          {
            title: "Research user problems.",
            description: "Synthesize interviews, surveys, or workflow observations into core pain points.",
            priority: "high",
            startOffsetDays: 2,
            dueOffsetDays: 6,
          },
          {
            title: "Analyze competing products.",
            description: "Benchmark features, pricing models, UX patterns, and unmet gaps.",
            priority: "medium",
            startOffsetDays: 3,
            dueOffsetDays: 6,
          },
          {
            title: "Define core features.",
            description: "Draft candidate capabilities mapped directly to validated user problems.",
            priority: "high",
            startOffsetDays: 6,
            dueOffsetDays: 8,
          },
          {
            title: "Prepare user personas.",
            description: "Summarize goals, workflows, constraints, and technical comfort per segment.",
            priority: "medium",
            startOffsetDays: 6,
            dueOffsetDays: 8,
          },
          {
            title: "Write functional requirements.",
            description: "Specify user stories, edge cases, and acceptance criteria for core flows.",
            priority: "high",
            startOffsetDays: 8,
            dueOffsetDays: 11,
            subtasks: [
              {
                title: "Document role permissions and access matrix",
                description: "Clarify which roles can view, create, edit, and delete each resource.",
                startOffsetDays: 9,
                dueOffsetDays: 11,
              },
            ],
          },
          {
            title: "Write non-functional requirements.",
            description: "Define performance, security, reliability, accessibility, and compliance targets.",
            priority: "high",
            startOffsetDays: 9,
            dueOffsetDays: 11,
          },
          {
            title: "Define MVP scope.",
            description: "Separate must-have launch features from post-MVP backlog items.",
            priority: "urgent",
            startOffsetDays: 11,
            dueOffsetDays: 12,
          },
          {
            title: "Create product requirements document.",
            description: "Publish the approved PRD linking vision, scope, personas, and success metrics.",
            priority: "urgent",
            startOffsetDays: 12,
            dueOffsetDays: 14,
          },
        ],
      },
      {
        title: "Phase 2: Architecture and Design",
        description: "Design stack, architecture, schema, APIs, auth, and UI system.",
        listName: "Technical Planning",
        milestoneTitle: "Architecture and Design Approved",
        milestoneDescription: "Technical specs, schema, security design, and UI wireframes approved.",
        milestoneOffsetDays: 28,
        tasks: [
          {
            title: "Select technology stack.",
            description: "Evaluate and lock frontend, backend, database, and hosting choices.",
            priority: "high",
            startOffsetDays: 15,
            dueOffsetDays: 17,
          },
          {
            title: "Define system architecture.",
            description: "Diagram components, data flows, external integrations, and failure boundaries.",
            priority: "high",
            startOffsetDays: 16,
            dueOffsetDays: 19,
          },
          {
            title: "Design database schema.",
            description: "Model tables, keys, constraints, indexes, and multi-tenant scoping.",
            priority: "urgent",
            startOffsetDays: 18,
            dueOffsetDays: 21,
            subtasks: [
              {
                title: "Plan row-level security and tenant isolation rules",
                description: "Enforce server and database authorization before writing queries.",
                startOffsetDays: 19,
                dueOffsetDays: 21,
              },
            ],
          },
          {
            title: "Define API structure.",
            description: "Document endpoints/actions, payloads, validation schemas, and error formats.",
            priority: "high",
            startOffsetDays: 20,
            dueOffsetDays: 23,
          },
          {
            title: "Design authentication and authorization.",
            description: "Specify login, sessions, password recovery, RBAC, and secret handling.",
            priority: "urgent",
            startOffsetDays: 20,
            dueOffsetDays: 23,
          },
          {
            title: "Create UI wireframes.",
            description: "Sketch primary screens, navigation hierarchy, and key user journeys.",
            priority: "high",
            startOffsetDays: 17,
            dueOffsetDays: 23,
          },
          {
            title: "Create UI design system.",
            description: "Define color tokens, typography, spacing, components, and light/dark rules.",
            priority: "medium",
            startOffsetDays: 22,
            dueOffsetDays: 26,
          },
          {
            title: "Review technical risks.",
            description: "Assess bottlenecks, vendor quotas, cost limits, and migration hazards.",
            priority: "high",
            startOffsetDays: 24,
            dueOffsetDays: 26,
          },
          {
            title: "Prepare development roadmap.",
            description: "Sequence implementation milestones and sprint deliverables through launch.",
            priority: "high",
            startOffsetDays: 26,
            dueOffsetDays: 28,
          },
        ],
      },
      {
        title: "Phase 3: Development",
        description: "Build core platform foundation, backend APIs, UI, and main features.",
        listName: "Implementation",
        milestoneTitle: "MVP Development Completed",
        milestoneDescription: "All scoped MVP features implemented, integrated, and code-reviewed.",
        milestoneOffsetDays: 63,
        tasks: [
          {
            title: "Set up development environment.",
            description: "Configure local runtime, env templates, linting, formatting, and test runner.",
            priority: "high",
            startOffsetDays: 29,
            dueOffsetDays: 31,
          },
          {
            title: "Configure repository and branching strategy.",
            description: "Set up protected branches, CI checks, commit conventions, and PR rules.",
            priority: "medium",
            startOffsetDays: 29,
            dueOffsetDays: 31,
          },
          {
            title: "Implement authentication.",
            description: "Build signup, login, logout, password recovery, and protected route checks.",
            priority: "urgent",
            startOffsetDays: 31,
            dueOffsetDays: 37,
          },
          {
            title: "Implement database models.",
            description: "Author sequential migrations, constraints, triggers, indexes, and RLS policies.",
            priority: "urgent",
            startOffsetDays: 31,
            dueOffsetDays: 39,
          },
          {
            title: "Develop core backend APIs.",
            description: "Implement validated server actions or API routes with strict authorization.",
            priority: "high",
            startOffsetDays: 38,
            dueOffsetDays: 49,
          },
          {
            title: "Develop frontend components.",
            description: "Build accessible, responsive UI components matching the design system.",
            priority: "high",
            startOffsetDays: 36,
            dueOffsetDays: 50,
            subtasks: [
              {
                title: "Implement loading, empty, and error states",
                description: "Handle async latency, empty datasets, and failures gracefully.",
                startOffsetDays: 44,
                dueOffsetDays: 50,
              },
            ],
          },
          {
            title: "Integrate frontend and backend.",
            description: "Connect forms, views, pagination, and optimistic updates to real persistence.",
            priority: "high",
            startOffsetDays: 48,
            dueOffsetDays: 55,
          },
          {
            title: "Implement main product features.",
            description: "Complete remaining MVP user flows end-to-end.",
            priority: "urgent",
            startOffsetDays: 45,
            dueOffsetDays: 59,
          },
          {
            title: "Implement error handling and validation.",
            description: "Validate all inputs at trust boundaries and show safe, clear feedback.",
            priority: "high",
            startOffsetDays: 54,
            dueOffsetDays: 61,
          },
          {
            title: "Conduct code reviews.",
            description: "Review pull requests for correctness, maintainability, performance, and security.",
            priority: "high",
            startOffsetDays: 35,
            dueOffsetDays: 63,
          },
        ],
      },
      {
        title: "Phase 4: Testing and Quality Assurance",
        description: "Verify functionality, security, responsiveness, and database integrity.",
        listName: "QA and Validation",
        milestoneTitle: "QA Approved",
        milestoneDescription: "Critical defects resolved and full regression suite passing.",
        milestoneOffsetDays: 77,
        tasks: [
          {
            title: "Prepare test cases.",
            description: "Write functional, edge-case, negative, and security test scenarios.",
            priority: "high",
            startOffsetDays: 64,
            dueOffsetDays: 66,
          },
          {
            title: "Perform unit testing.",
            description: "Test pure business logic, helpers, validation schemas, and utilities.",
            priority: "high",
            startOffsetDays: 65,
            dueOffsetDays: 68,
          },
          {
            title: "Perform integration testing.",
            description: "Verify interactions across UI actions, services, and persistence layers.",
            priority: "high",
            startOffsetDays: 66,
            dueOffsetDays: 69,
          },
          {
            title: "Perform API testing.",
            description: "Test valid, malformed, unauthorized, duplicate, and boundary requests.",
            priority: "high",
            startOffsetDays: 67,
            dueOffsetDays: 70,
          },
          {
            title: "Perform end-to-end testing.",
            description: "Execute critical user journeys in a real browser environment.",
            priority: "urgent",
            startOffsetDays: 67,
            dueOffsetDays: 72,
          },
          {
            title: "Test authentication and permissions.",
            description: "Verify role boundaries, session expiry, and cross-tenant isolation.",
            priority: "urgent",
            startOffsetDays: 68,
            dueOffsetDays: 72,
            subtasks: [
              {
                title: "Verify cross-workspace access is denied",
                description: "Probe APIs and queries with separate accounts in distinct workspaces.",
                startOffsetDays: 69,
                dueOffsetDays: 72,
              },
            ],
          },
          {
            title: "Test responsive layouts.",
            description: "Check mobile, tablet, laptop, and desktop viewports for overflow or clipping.",
            priority: "medium",
            startOffsetDays: 69,
            dueOffsetDays: 72,
          },
          {
            title: "Test database integrity.",
            description: "Confirm foreign keys, uniqueness, cascade rules, and migration consistency.",
            priority: "high",
            startOffsetDays: 69,
            dueOffsetDays: 73,
          },
          {
            title: "Fix critical bugs.",
            description: "Resolve P0 and P1 defects with root-cause fixes and regression tests.",
            priority: "urgent",
            startOffsetDays: 71,
            dueOffsetDays: 75,
          },
          {
            title: "Conduct regression testing.",
            description: "Re-run automated and key manual suites after all bug fixes land.",
            priority: "urgent",
            startOffsetDays: 75,
            dueOffsetDays: 77,
          },
        ],
      },
      {
        title: "Phase 5: Deployment and Launch",
        description: "Release safely to production, verify live flows, and announce launch.",
        listName: "Release Management",
        milestoneTitle: "Product Launched",
        milestoneDescription: "Production live, smoke-tested, monitored, and announced to users.",
        milestoneOffsetDays: 87,
        tasks: [
          {
            title: "Prepare production environment.",
            description: "Provision hosting, database, custom domain, and TLS certificates.",
            priority: "high",
            startOffsetDays: 78,
            dueOffsetDays: 79,
          },
          {
            title: "Configure environment variables.",
            description: "Set runtime secrets and public URLs safely without committing credentials.",
            priority: "urgent",
            startOffsetDays: 78,
            dueOffsetDays: 80,
          },
          {
            title: "Review database migrations.",
            description: "Verify migration order, backups, and zero destructive statements.",
            priority: "urgent",
            startOffsetDays: 79,
            dueOffsetDays: 81,
          },
          {
            title: "Perform security review.",
            description: "Check headers, exposed keys, dependency advisories, and RLS policies.",
            priority: "urgent",
            startOffsetDays: 79,
            dueOffsetDays: 82,
          },
          {
            title: "Build production application.",
            description: "Run typecheck, lint, tests, and optimized production build cleanly.",
            priority: "high",
            startOffsetDays: 81,
            dueOffsetDays: 82,
          },
          {
            title: "Deploy application.",
            description: "Release verified build to production and apply approved migrations.",
            priority: "urgent",
            startOffsetDays: 82,
            dueOffsetDays: 83,
          },
          {
            title: "Verify production functionality.",
            description: "Run post-deploy smoke tests across auth, CRUD, and core workflows.",
            priority: "urgent",
            startOffsetDays: 83,
            dueOffsetDays: 84,
            subtasks: [
              {
                title: "Verify auth redirects and email links in production",
                description: "Confirm callback URLs match the production origin.",
                startOffsetDays: 83,
                dueOffsetDays: 84,
              },
            ],
          },
          {
            title: "Monitor application errors.",
            description: "Watch server logs, error rates, latency, and database health closely.",
            priority: "high",
            startOffsetDays: 83,
            dueOffsetDays: 86,
          },
          {
            title: "Prepare release documentation.",
            description: "Publish changelog, setup notes, known limitations, and rollback guide.",
            priority: "medium",
            startOffsetDays: 84,
            dueOffsetDays: 86,
          },
          {
            title: "Announce product launch.",
            description: "Notify customers, stakeholders, and internal teams of launch availability.",
            priority: "medium",
            startOffsetDays: 86,
            dueOffsetDays: 87,
          },
        ],
      },
      {
        title: "Phase 6: Post-Launch and Maintenance",
        description: "Learn from real usage, prioritize improvements, and plan iteration two.",
        listName: "Product Improvement",
        milestoneTitle: "First Improvement Cycle Completed",
        milestoneDescription: "Feedback reviewed, performance audited, next iteration scoped.",
        milestoneOffsetDays: 101,
        tasks: [
          {
            title: "Collect user feedback.",
            description: "Gather support tickets, user interviews, and early-adopter impressions.",
            priority: "high",
            startOffsetDays: 88,
            dueOffsetDays: 93,
          },
          {
            title: "Monitor product usage.",
            description: "Track adoption, activation funnels, and feature retention trends.",
            priority: "medium",
            startOffsetDays: 88,
            dueOffsetDays: 94,
          },
          {
            title: "Identify product issues.",
            description: "Triage bugs, friction points, and reliability gaps reported post-launch.",
            priority: "high",
            startOffsetDays: 91,
            dueOffsetDays: 95,
          },
          {
            title: "Prioritize improvements.",
            description: "Rank fixes and enhancements by user impact, risk, and engineering effort.",
            priority: "high",
            startOffsetDays: 95,
            dueOffsetDays: 97,
          },
          {
            title: "Plan the next development iteration.",
            description: "Scope goals, dates, and deliverables for release 1.1.",
            priority: "medium",
            startOffsetDays: 97,
            dueOffsetDays: 99,
          },
          {
            title: "Review performance.",
            description: "Audit Core Web Vitals, slow queries, and resource quotas.",
            priority: "medium",
            startOffsetDays: 94,
            dueOffsetDays: 99,
          },
          {
            title: "Update documentation.",
            description: "Refresh user guides, architecture notes, and operational runbooks.",
            priority: "low",
            startOffsetDays: 98,
            dueOffsetDays: 101,
          },
        ],
      },
    ],
  }),

  // 3. WEBSITE DESIGN AND LAUNCH
  buildTemplate({
    slug: "website-design-and-launch",
    name: "Website Design and Launch",
    description:
      "End-to-end blueprint for planning, designing, writing, building, testing, and launching a responsive, SEO-ready website.",
    category: "Web Development / Design",
    icon: "globe",
    color: "#7c3aed",
    estimatedDuration: "6–10 weeks",
    tags: ["website", "design", "ux", "seo", "frontend", "launch"],
    suitableProjectTypes: [
      "Company marketing websites",
      "Product landing sites",
      "Portfolio and agency redesigns",
      "Documentation or informational portals",
    ],
    recommendedRoles: [
      "Project Lead",
      "UI/UX Designer",
      "Copywriter / Content Strategist",
      "Frontend Developer",
      "QA Reviewer",
      "SEO / Analytics Lead",
    ],
    objectives: [
      "Clarify site goals, sitemap, brand identity, and conversion journeys before design starts.",
      "Deliver polished, accessible, responsive pages paired with approved SEO-ready content.",
      "Launch cleanly with verified domain, SSL, forms, analytics, and maintenance procedures.",
    ],
    completionCriteria: [
      "All links, forms, responsive breakpoints, accessibility checks, and SEO tags pass QA.",
      "Domain, SSL, production deployment, and analytics tracking are verified live.",
      "Post-launch maintenance schedule and backup/update checklist are handed over.",
    ],
    recommendedWorkflow:
      "Advance from Discovery through UX/UI Design and Content in parallel where helpful, then Development, QA, and Launch. Collect design and copy approvals in Discussions before building pages.",
    extraDeps: [
      [0, 5, 7],
      [1, 1, 2],
      [1, 2, 3],
      [2, 0, 6],
      [3, 2, 3],
      [3, 3, 4],
      [4, 7, 8],
      [5, 2, 3],
      [5, 3, 4],
    ],
    phases: [
      {
        title: "Phase 1: Discovery",
        description: "Define goals, audience, sitemap, functionality, and approved scope.",
        listName: "Website Requirements",
        milestoneTitle: "Discovery Approved",
        milestoneDescription: "Goals, sitemap, assets, and functional scope approved.",
        milestoneOffsetDays: 7,
        tasks: [
          {
            title: "Define website goals.",
            description: "Identify primary objectives such as leads, bookings, awareness, or sales.",
            priority: "high",
            startOffsetDays: 0,
            dueOffsetDays: 1,
          },
          {
            title: "Identify target audience.",
            description: "Document visitor personas, needs, and primary questions they expect answered.",
            priority: "high",
            startOffsetDays: 1,
            dueOffsetDays: 2,
          },
          {
            title: "Analyze competitor websites.",
            description: "Review peer sites for layout strengths, messaging gaps, and differentiation.",
            priority: "medium",
            startOffsetDays: 1,
            dueOffsetDays: 3,
          },
          {
            title: "Identify required pages.",
            description: "List core pages, legal pages, conversion pages, and reusable templates.",
            priority: "high",
            startOffsetDays: 3,
            dueOffsetDays: 4,
          },
          {
            title: "Define website functionality.",
            description: "Specify forms, search, CMS, integrations, and interactive features.",
            priority: "high",
            startOffsetDays: 3,
            dueOffsetDays: 5,
          },
          {
            title: "Prepare sitemap.",
            description: "Organize navigation hierarchy and internal linking structure.",
            priority: "high",
            startOffsetDays: 4,
            dueOffsetDays: 6,
          },
          {
            title: "Collect brand assets.",
            description: "Gather logos, approved photography, guidelines, and visual references.",
            priority: "medium",
            startOffsetDays: 2,
            dueOffsetDays: 6,
          },
          {
            title: "Approve website scope.",
            description: "Confirm pages, features, and timeline with stakeholders.",
            priority: "urgent",
            startOffsetDays: 6,
            dueOffsetDays: 7,
          },
        ],
      },
      {
        title: "Phase 2: UX and UI Design",
        description: "Craft wireframes, responsive visual layouts, and accessible design tokens.",
        listName: "Design",
        milestoneTitle: "Design Approved",
        milestoneDescription: "Final desktop and mobile page designs approved for build.",
        milestoneOffsetDays: 18,
        tasks: [
          {
            title: "Create user journeys.",
            description: "Map visitor paths from entry pages to key conversion actions.",
            priority: "high",
            startOffsetDays: 8,
            dueOffsetDays: 9,
          },
          {
            title: "Prepare page wireframes.",
            description: "Produce low-fidelity layouts defining hierarchy and content placement.",
            priority: "high",
            startOffsetDays: 9,
            dueOffsetDays: 11,
          },
          {
            title: "Design homepage.",
            description: "Create high-fidelity hero, value propositions, proof, and CTA sections.",
            priority: "urgent",
            startOffsetDays: 11,
            dueOffsetDays: 14,
          },
          {
            title: "Design internal pages.",
            description: "Design consistent layouts for about, services/products, and contact pages.",
            priority: "high",
            startOffsetDays: 13,
            dueOffsetDays: 16,
          },
          {
            title: "Define typography and colors.",
            description: "Finalize font scale, palette, contrast ratios, and component states.",
            priority: "medium",
            startOffsetDays: 11,
            dueOffsetDays: 13,
          },
          {
            title: "Design mobile layouts.",
            description: "Adapt navigation, grids, and spacing for small viewports.",
            priority: "high",
            startOffsetDays: 14,
            dueOffsetDays: 16,
            subtasks: [
              {
                title: "Verify touch target sizes and mobile menu flow",
                description: "Ensure comfortable tapping and clear navigation on 375px screens.",
                startOffsetDays: 15,
                dueOffsetDays: 16,
              },
            ],
          },
          {
            title: "Review accessibility.",
            description: "Check color contrast, focus styles, heading order, and readable type sizes.",
            priority: "high",
            startOffsetDays: 15,
            dueOffsetDays: 17,
          },
          {
            title: "Collect design feedback.",
            description: "Share prototypes and gather consolidated revision notes.",
            priority: "medium",
            startOffsetDays: 16,
            dueOffsetDays: 17,
          },
          {
            title: "Approve final designs.",
            description: "Lock final visual specifications ready for development handoff.",
            priority: "urgent",
            startOffsetDays: 17,
            dueOffsetDays: 18,
          },
        ],
      },
      {
        title: "Phase 3: Content Preparation",
        description: "Write copy, prepare visuals, and finalize SEO metadata before launch.",
        listName: "Content",
        milestoneTitle: "Content Ready",
        milestoneDescription: "All page copy, visuals, and SEO metadata reviewed and approved.",
        milestoneOffsetDays: 26,
        tasks: [
          {
            title: "Prepare homepage content.",
            description: "Draft headlines, value propositions, proof points, and CTA copy.",
            priority: "high",
            startOffsetDays: 19,
            dueOffsetDays: 21,
          },
          {
            title: "Write about page.",
            description: "Tell the organization's story, mission, team highlights, and credibility.",
            priority: "medium",
            startOffsetDays: 19,
            dueOffsetDays: 22,
          },
          {
            title: "Prepare service or product pages.",
            description: "Detail offerings, benefits, FAQs, and clear next steps.",
            priority: "high",
            startOffsetDays: 20,
            dueOffsetDays: 23,
          },
          {
            title: "Prepare contact information.",
            description: "Verify email, phone, address, social links, and support hours.",
            priority: "medium",
            startOffsetDays: 20,
            dueOffsetDays: 21,
          },
          {
            title: "Create required images.",
            description: "Produce, optimize, and compress licensed visuals with alt descriptions.",
            priority: "medium",
            startOffsetDays: 20,
            dueOffsetDays: 24,
            subtasks: [
              {
                title: "Export responsive WebP/optimized assets",
                description: "Keep image payloads lean for strong Core Web Vitals.",
                startOffsetDays: 22,
                dueOffsetDays: 24,
              },
            ],
          },
          {
            title: "Prepare SEO titles and descriptions.",
            description: "Draft unique titles, meta descriptions, Open Graph text, and target terms.",
            priority: "high",
            startOffsetDays: 22,
            dueOffsetDays: 24,
          },
          {
            title: "Review content accuracy.",
            description: "Proofread copy for clarity, grammar, tone, and factual accuracy.",
            priority: "high",
            startOffsetDays: 24,
            dueOffsetDays: 25,
          },
          {
            title: "Approve website content.",
            description: "Confirm all final text and media are signed off for production.",
            priority: "urgent",
            startOffsetDays: 25,
            dueOffsetDays: 26,
          },
        ],
      },
      {
        title: "Phase 4: Development",
        description: "Build responsive pages, navigation, forms, integrations, and SEO markup.",
        listName: "Website Implementation",
        milestoneTitle: "Development Completed",
        milestoneDescription: "Complete website built and ready for QA across browsers and devices.",
        milestoneOffsetDays: 42,
        tasks: [
          {
            title: "Set up development environment.",
            description: "Initialize repository, dependencies, linters, and preview deployment.",
            priority: "high",
            startOffsetDays: 27,
            dueOffsetDays: 28,
          },
          {
            title: "Configure project structure.",
            description: "Organize routes, shared layout components, assets, and design tokens.",
            priority: "medium",
            startOffsetDays: 28,
            dueOffsetDays: 29,
          },
          {
            title: "Implement responsive navigation.",
            description: "Build accessible desktop header, dropdowns, footer, and mobile drawer.",
            priority: "high",
            startOffsetDays: 29,
            dueOffsetDays: 31,
          },
          {
            title: "Develop homepage.",
            description: "Build approved homepage sections with responsive styling and real content.",
            priority: "urgent",
            startOffsetDays: 31,
            dueOffsetDays: 35,
          },
          {
            title: "Develop internal pages.",
            description: "Implement about, service/product, contact, and supporting pages.",
            priority: "high",
            startOffsetDays: 33,
            dueOffsetDays: 38,
          },
          {
            title: "Implement forms.",
            description: "Build contact or lead forms with validation, spam protection, and feedback states.",
            priority: "high",
            startOffsetDays: 35,
            dueOffsetDays: 39,
          },
          {
            title: "Integrate backend or CMS if required.",
            description: "Connect dynamic content feeds, email delivery, or backend endpoints.",
            priority: "medium",
            startOffsetDays: 36,
            dueOffsetDays: 40,
          },
          {
            title: "Integrate analytics.",
            description: "Add privacy-friendly page view and conversion event tracking.",
            priority: "medium",
            startOffsetDays: 39,
            dueOffsetDays: 40,
          },
          {
            title: "Implement SEO fundamentals.",
            description: "Configure metadata, canonical URLs, sitemap.xml, robots.txt, and alt text.",
            priority: "high",
            startOffsetDays: 39,
            dueOffsetDays: 41,
          },
          {
            title: "Review cross-browser compatibility.",
            description: "Test rendering and interactions across Chrome, Safari, Edge, and Firefox.",
            priority: "high",
            startOffsetDays: 40,
            dueOffsetDays: 42,
          },
        ],
      },
      {
        title: "Phase 5: Testing",
        description: "Verify links, forms, responsiveness, performance, accessibility, and SEO.",
        listName: "Website QA",
        milestoneTitle: "Website Ready for Launch",
        milestoneDescription: "QA passed with zero launch-blocking issues and sign-off recorded.",
        milestoneOffsetDays: 50,
        tasks: [
          {
            title: "Test all website links.",
            description: "Check internal routes, anchor links, external targets, and 404 handling.",
            priority: "high",
            startOffsetDays: 43,
            dueOffsetDays: 44,
          },
          {
            title: "Test forms and submissions.",
            description: "Verify validation, error handling, confirmation state, and received payloads.",
            priority: "urgent",
            startOffsetDays: 43,
            dueOffsetDays: 45,
          },
          {
            title: "Test mobile responsiveness.",
            description: "Verify phones and tablets for layout stability, readability, and zero overflow.",
            priority: "high",
            startOffsetDays: 44,
            dueOffsetDays: 46,
          },
          {
            title: "Test desktop layouts.",
            description: "Verify laptop, wide desktop, and zoom scaling layouts.",
            priority: "medium",
            startOffsetDays: 44,
            dueOffsetDays: 46,
          },
          {
            title: "Test page loading performance.",
            description: "Run Lighthouse/Web Vitals audits and optimize slow assets or scripts.",
            priority: "high",
            startOffsetDays: 45,
            dueOffsetDays: 47,
          },
          {
            title: "Check accessibility.",
            description: "Audit keyboard navigation, focus states, ARIA labels, and contrast.",
            priority: "high",
            startOffsetDays: 45,
            dueOffsetDays: 47,
          },
          {
            title: "Validate SEO metadata.",
            description: "Verify titles, descriptions, social previews, and sitemap indexing rules.",
            priority: "medium",
            startOffsetDays: 46,
            dueOffsetDays: 47,
          },
          {
            title: "Fix identified bugs.",
            description: "Patch broken links, layout issues, and QA findings before approval.",
            priority: "urgent",
            startOffsetDays: 47,
            dueOffsetDays: 49,
            subtasks: [
              {
                title: "Re-test resolved issues on preview URL",
                description: "Confirm every fix works cleanly outside localhost.",
                startOffsetDays: 48,
                dueOffsetDays: 49,
              },
            ],
          },
          {
            title: "Obtain final approval.",
            description: "Get stakeholder sign-off to proceed with domain cutover and launch.",
            priority: "urgent",
            startOffsetDays: 49,
            dueOffsetDays: 50,
          },
        ],
      },
      {
        title: "Phase 6: Launch and Maintenance",
        description: "Deploy to production domain, confirm live health, and plan upkeep.",
        listName: "Launch",
        milestoneTitle: "Website Launched",
        milestoneDescription: "Live site verified under custom domain with SSL and monitoring.",
        milestoneOffsetDays: 56,
        tasks: [
          {
            title: "Configure domain.",
            description: "Set DNS A/CNAME records, apex redirect, and verify propagation.",
            priority: "urgent",
            startOffsetDays: 51,
            dueOffsetDays: 52,
          },
          {
            title: "Configure production hosting.",
            description: "Confirm production branch, env variables, caching, and error pages.",
            priority: "high",
            startOffsetDays: 51,
            dueOffsetDays: 52,
          },
          {
            title: "Configure SSL.",
            description: "Verify HTTPS certificate issuance, renewal, and HTTP-to-HTTPS redirect.",
            priority: "urgent",
            startOffsetDays: 52,
            dueOffsetDays: 53,
          },
          {
            title: "Deploy website.",
            description: "Promote the approved production build live.",
            priority: "urgent",
            startOffsetDays: 53,
            dueOffsetDays: 53,
          },
          {
            title: "Verify production pages.",
            description: "Smoke-test homepage, internal pages, images, and navigation on live URL.",
            priority: "urgent",
            startOffsetDays: 53,
            dueOffsetDays: 54,
          },
          {
            title: "Test production forms.",
            description: "Submit a real test entry and confirm end-to-end delivery.",
            priority: "high",
            startOffsetDays: 53,
            dueOffsetDays: 54,
          },
          {
            title: "Verify analytics.",
            description: "Confirm live traffic and conversion events register in the dashboard.",
            priority: "medium",
            startOffsetDays: 54,
            dueOffsetDays: 55,
          },
          {
            title: "Monitor launch issues.",
            description: "Watch error logs, uptime, and user feedback during the launch window.",
            priority: "high",
            startOffsetDays: 54,
            dueOffsetDays: 56,
          },
          {
            title: "Prepare maintenance plan.",
            description: "Document update cadence, backups, content ownership, and dependency checks.",
            priority: "low",
            startOffsetDays: 55,
            dueOffsetDays: 56,
          },
        ],
      },
    ],
  }),

  // 4. DIGITAL MARKETING CAMPAIGN
  buildTemplate({
    slug: "digital-marketing-campaign",
    name: "Digital Marketing Campaign",
    description:
      "Structured workflow for planning, producing, launching, optimizing, and reporting on multi-channel digital marketing campaigns.",
    category: "Marketing",
    icon: "megaphone",
    color: "#d97706",
    estimatedDuration: "6–8 weeks",
    tags: ["marketing", "campaign", "growth", "social", "email", "analytics"],
    suitableProjectTypes: [
      "Product launch campaigns",
      "Lead generation programs",
      "Seasonal promotional campaigns",
      "Brand awareness initiatives",
    ],
    recommendedRoles: [
      "Campaign Manager",
      "Content Writer",
      "Graphic / Video Designer",
      "Paid Media / Growth Specialist",
      "Marketing Analyst",
    ],
    objectives: [
      "Ground campaign messaging, channels, and KPIs in audience and competitor research.",
      "Produce brand-consistent creative assets and launch smoothly across target channels.",
      "Measure conversions, optimize spend in-flight, and document ROI and lessons learned.",
    ],
    completionCriteria: [
      "All approved campaign assets are published across selected channels on schedule.",
      "Performance metrics, lead counts, spend, and conversion rates are tracked and reviewed.",
      "Final campaign report with ROI analysis and asset archive is completed.",
    ],
    recommendedWorkflow:
      "Use Research and Planning to lock KPIs and budget before producing creative assets. Track publishing dates on Calendar and review live performance iterations in Discussions.",
    extraDeps: [
      [0, 1, 5],
      [1, 0, 1],
      [1, 3, 8],
      [2, 0, 3],
      [2, 6, 7],
      [3, 0, 1],
      [4, 4, 8],
      [5, 0, 4],
    ],
    phases: [
      {
        title: "Phase 1: Research and Objectives",
        description: "Define goals, audience insights, positioning, channels, and KPIs.",
        listName: "Campaign Research",
        milestoneTitle: "Campaign Strategy Approved",
        milestoneDescription: "Audience, positioning, channels, and success metrics approved.",
        milestoneOffsetDays: 7,
        tasks: [
          {
            title: "Define campaign objectives.",
            description: "Set clear awareness, traffic, lead, or revenue goals for the campaign.",
            priority: "high",
            startOffsetDays: 0,
            dueOffsetDays: 1,
          },
          {
            title: "Identify target audience.",
            description: "Define buyer segments, demographics, roles, and active platforms.",
            priority: "high",
            startOffsetDays: 1,
            dueOffsetDays: 2,
          },
          {
            title: "Research customer problems.",
            description: "Review sales notes, reviews, and search queries to surface real objections.",
            priority: "high",
            startOffsetDays: 2,
            dueOffsetDays: 4,
          },
          {
            title: "Analyze competitors.",
            description: "Audit competing offers, ad messaging, landing pages, and channel mix.",
            priority: "medium",
            startOffsetDays: 2,
            dueOffsetDays: 4,
          },
          {
            title: "Research market trends.",
            description: "Check seasonal timing, industry shifts, and relevant conversation topics.",
            priority: "low",
            startOffsetDays: 3,
            dueOffsetDays: 5,
          },
          {
            title: "Define campaign positioning.",
            description: "Craft the unique promise and angle that sets this offer apart.",
            priority: "high",
            startOffsetDays: 4,
            dueOffsetDays: 6,
          },
          {
            title: "Identify campaign channels.",
            description: "Select email, social, search, partnerships, or paid channels matching the audience.",
            priority: "high",
            startOffsetDays: 5,
            dueOffsetDays: 6,
          },
          {
            title: "Define success metrics.",
            description: "Lock primary KPIs, attribution tracking, and baseline benchmarks.",
            priority: "urgent",
            startOffsetDays: 6,
            dueOffsetDays: 7,
          },
        ],
      },
      {
        title: "Phase 2: Campaign Planning",
        description: "Build content strategy, calendar, budget, landing requirements, and targets.",
        listName: "Strategy and Budget",
        milestoneTitle: "Campaign Plan Approved",
        milestoneDescription: "Budget, schedule, roles, and conversion targets signed off.",
        milestoneOffsetDays: 14,
        tasks: [
          {
            title: "Define campaign message.",
            description: "Write the core headline, supporting points, and CTA narrative.",
            priority: "high",
            startOffsetDays: 8,
            dueOffsetDays: 9,
          },
          {
            title: "Create content strategy.",
            description: "Map formats, topics, and funnel stage coverage per channel.",
            priority: "high",
            startOffsetDays: 9,
            dueOffsetDays: 11,
          },
          {
            title: "Prepare campaign calendar.",
            description: "Schedule launch dates, email drops, social posts, and review checkpoints.",
            priority: "high",
            startOffsetDays: 10,
            dueOffsetDays: 12,
          },
          {
            title: "Allocate marketing budget.",
            description: "Split spend across production, tools, and media tests with clear caps.",
            priority: "high",
            startOffsetDays: 10,
            dueOffsetDays: 12,
          },
          {
            title: "Assign team responsibilities.",
            description: "Clarify owners for copy, design, publishing, inquiries, and reporting.",
            priority: "medium",
            startOffsetDays: 11,
            dueOffsetDays: 12,
          },
          {
            title: "Define lead generation strategy.",
            description: "Specify offer magnets, forms, qualification rules, and follow-up sequence.",
            priority: "high",
            startOffsetDays: 11,
            dueOffsetDays: 13,
          },
          {
            title: "Prepare landing page requirements.",
            description: "Outline page sections, proof elements, form fields, and tracking tags.",
            priority: "medium",
            startOffsetDays: 11,
            dueOffsetDays: 13,
          },
          {
            title: "Set conversion targets.",
            description: "Establish realistic CTR, signup, lead, and CPL goals.",
            priority: "medium",
            startOffsetDays: 12,
            dueOffsetDays: 13,
          },
          {
            title: "Approve campaign plan.",
            description: "Review calendar, budget, and targets to obtain launch-prep approval.",
            priority: "urgent",
            startOffsetDays: 13,
            dueOffsetDays: 14,
          },
        ],
      },
      {
        title: "Phase 3: Content and Creative Production",
        description: "Produce copy, graphics, video, emails, landing page, and approved ads.",
        listName: "Creative Development",
        milestoneTitle: "Campaign Assets Ready",
        milestoneDescription: "All creatives, emails, ads, and landing pages approved for launch.",
        milestoneOffsetDays: 26,
        tasks: [
          {
            title: "Prepare campaign copy.",
            description: "Draft headlines, social captions, landing text, and CTA variants.",
            priority: "high",
            startOffsetDays: 15,
            dueOffsetDays: 19,
          },
          {
            title: "Design social media creatives.",
            description: "Produce sized graphics and carousels tailored to each platform.",
            priority: "high",
            startOffsetDays: 17,
            dueOffsetDays: 22,
          },
          {
            title: "Create promotional videos if required.",
            description: "Script, record, edit, and caption short-form promo clips.",
            priority: "medium",
            startOffsetDays: 17,
            dueOffsetDays: 23,
          },
          {
            title: "Prepare email content.",
            description: "Draft announcement, nurture, and reminder email templates with links.",
            priority: "high",
            startOffsetDays: 19,
            dueOffsetDays: 22,
            subtasks: [
              {
                title: "Test email links, UTMs, and mobile rendering",
                description: "Send test copies across clients before scheduling.",
                startOffsetDays: 21,
                dueOffsetDays: 22,
              },
            ],
          },
          {
            title: "Develop landing page.",
            description: "Build, connect tracking parameters, and QA the campaign destination page.",
            priority: "urgent",
            startOffsetDays: 18,
            dueOffsetDays: 24,
          },
          {
            title: "Prepare advertisement creatives.",
            description: "Create A/B test ad variations matching channel specs and compliance rules.",
            priority: "high",
            startOffsetDays: 20,
            dueOffsetDays: 24,
          },
          {
            title: "Review brand consistency.",
            description: "Audit voice, colors, logos, disclosures, and messaging alignment.",
            priority: "medium",
            startOffsetDays: 24,
            dueOffsetDays: 25,
          },
          {
            title: "Obtain creative approvals.",
            description: "Collect final sign-off on every asset scheduled for launch.",
            priority: "urgent",
            startOffsetDays: 25,
            dueOffsetDays: 26,
          },
        ],
      },
      {
        title: "Phase 4: Campaign Execution",
        description: "Publish across channels, track incoming leads, and respond actively.",
        listName: "Campaign Launch",
        milestoneTitle: "Campaign Launched",
        milestoneDescription: "Campaign live across all approved channels with tracking active.",
        milestoneOffsetDays: 38,
        tasks: [
          {
            title: "Publish campaign announcement.",
            description: "Go live with the flagship announcement post and landing page link.",
            priority: "urgent",
            startOffsetDays: 27,
            dueOffsetDays: 27,
          },
          {
            title: "Launch social media activities.",
            description: "Execute scheduled posts, stories, and community prompts.",
            priority: "high",
            startOffsetDays: 27,
            dueOffsetDays: 35,
          },
          {
            title: "Start email campaigns.",
            description: "Send initial launch drop and activate follow-up sequences.",
            priority: "high",
            startOffsetDays: 27,
            dueOffsetDays: 34,
          },
          {
            title: "Launch advertisements if applicable.",
            description: "Activate approved ad sets and verify spend caps and billing alerts.",
            priority: "high",
            startOffsetDays: 28,
            dueOffsetDays: 29,
          },
          {
            title: "Monitor campaign engagement.",
            description: "Check early CTR, comments, shares, and deliverability signals daily.",
            priority: "high",
            startOffsetDays: 28,
            dueOffsetDays: 36,
          },
          {
            title: "Track incoming leads.",
            description: "Verify leads flow cleanly into the CRM or tracking sheet with UTMs.",
            priority: "high",
            startOffsetDays: 28,
            dueOffsetDays: 37,
          },
          {
            title: "Respond to customer inquiries.",
            description: "Reply promptly to comments, messages, and questions across channels.",
            priority: "medium",
            startOffsetDays: 28,
            dueOffsetDays: 38,
          },
          {
            title: "Optimize campaign activities.",
            description: "Pause weak hooks, refresh timing, and amplify top-performing assets.",
            priority: "high",
            startOffsetDays: 32,
            dueOffsetDays: 38,
          },
        ],
      },
      {
        title: "Phase 5: Monitoring and Optimization",
        description: "Analyze channel performance, expenditure, conversion rate, and report results.",
        listName: "Performance Tracking",
        milestoneTitle: "Campaign Evaluation Completed",
        milestoneDescription: "Full mid/end-campaign analytics review and optimization report finished.",
        milestoneOffsetDays: 48,
        tasks: [
          {
            title: "Monitor impressions and reach.",
            description: "Track total visibility and frequency across each active channel.",
            priority: "medium",
            startOffsetDays: 39,
            dueOffsetDays: 42,
          },
          {
            title: "Track engagement.",
            description: "Measure clicks, replies, saves, shares, and video completion rates.",
            priority: "medium",
            startOffsetDays: 39,
            dueOffsetDays: 43,
          },
          {
            title: "Track website traffic.",
            description: "Segment referral sessions, bounce rate, and time on landing page.",
            priority: "high",
            startOffsetDays: 40,
            dueOffsetDays: 43,
          },
          {
            title: "Monitor leads.",
            description: "Review total lead volume and lead quality scores by source.",
            priority: "high",
            startOffsetDays: 40,
            dueOffsetDays: 44,
          },
          {
            title: "Measure conversion rate.",
            description: "Calculate visitor-to-lead and lead-to-customer conversion ratios.",
            priority: "high",
            startOffsetDays: 41,
            dueOffsetDays: 45,
          },
          {
            title: "Review campaign expenditure.",
            description: "Reconcile actual media and production spend against approved budget.",
            priority: "high",
            startOffsetDays: 42,
            dueOffsetDays: 45,
          },
          {
            title: "Identify underperforming channels.",
            description: "Flag high-cost, low-converting segments to reallocate or retire.",
            priority: "medium",
            startOffsetDays: 43,
            dueOffsetDays: 46,
          },
          {
            title: "Optimize campaign content.",
            description: "Refine messaging, offers, or landing elements based on observed data.",
            priority: "high",
            startOffsetDays: 44,
            dueOffsetDays: 47,
          },
          {
            title: "Prepare performance report.",
            description: "Compile metrics dashboard summarizing trends, wins, and blockers.",
            priority: "urgent",
            startOffsetDays: 46,
            dueOffsetDays: 48,
          },
        ],
      },
      {
        title: "Phase 6: Closure",
        description: "Evaluate ROI, capture learnings, publish final report, and archive assets.",
        listName: "Final Reporting",
        milestoneTitle: "Campaign Closed",
        milestoneDescription: "Final ROI report delivered and reusable creative assets archived.",
        milestoneOffsetDays: 55,
        tasks: [
          {
            title: "Compare results against objectives.",
            description: "Evaluate actual KPIs against targets established in Phase 1.",
            priority: "high",
            startOffsetDays: 49,
            dueOffsetDays: 50,
          },
          {
            title: "Calculate campaign ROI where data permits.",
            description: "Compute cost per lead, acquisition cost, and revenue return where available.",
            priority: "medium",
            startOffsetDays: 50,
            dueOffsetDays: 51,
          },
          {
            title: "Document successful strategies.",
            description: "Capture repeatable hooks, offers, audiences, and creative formats.",
            priority: "medium",
            startOffsetDays: 51,
            dueOffsetDays: 52,
          },
          {
            title: "Record lessons learned.",
            description: "Note process gaps, timing mistakes, and hypotheses for the next campaign.",
            priority: "medium",
            startOffsetDays: 51,
            dueOffsetDays: 53,
          },
          {
            title: "Prepare final campaign report.",
            description: "Share concise executive outcomes and recommendations with stakeholders.",
            priority: "high",
            startOffsetDays: 52,
            dueOffsetDays: 54,
            subtasks: [
              {
                title: "Summarize top 3 recommendations for next quarter",
                description: "Turn findings into concrete action items.",
                startOffsetDays: 53,
                dueOffsetDays: 54,
              },
            ],
          },
          {
            title: "Archive campaign assets.",
            description: "Store source files, final exports, copy decks, and reports cleanly.",
            priority: "low",
            startOffsetDays: 54,
            dueOffsetDays: 55,
          },
        ],
      },
    ],
  }),

  // 5. EVENT PLANNING AND MANAGEMENT
  buildTemplate({
    slug: "event-planning-and-management",
    name: "Event Planning and Management",
    description:
      "Complete operational checklist for organizing conferences, workshops, college events, webinars, and product launches from proposal to post-event follow-up.",
    category: "Events / Operations",
    icon: "calendar-check-2",
    color: "#059669",
    estimatedDuration: "8–12 weeks",
    tags: ["events", "conference", "workshop", "webinar", "operations"],
    suitableProjectTypes: [
      "Conferences and summits",
      "Workshops and training sessions",
      "College and community events",
      "Webinars and product launches",
    ],
    recommendedRoles: [
      "Event Lead / Producer",
      "Logistics & Venue Coordinator",
      "Marketing & Registration Lead",
      "Speaker Coordinator",
      "AV / Technical Lead",
      "Volunteer / Operations Crew",
    ],
    objectives: [
      "Align on event purpose, format, budget, venue, and permissions early enough to prevent rush risks.",
      "Drive registration, confirm speakers and vendors, and validate AV/run-of-show readiness.",
      "Execute event day smoothly, capture attendance and feedback, and publish post-event wrap-up.",
    ],
    completionCriteria: [
      "Event runs on schedule with attendance and participant feedback captured.",
      "Thank-you messages and shared event materials are distributed to attendees.",
      "Final expenditure review, event report, and archived materials are complete.",
    ],
    recommendedWorkflow:
      "Anchor the template schedule on your planning start date (or align milestones with your event date via Shift Dates). Track run-of-show milestones on Calendar and coordinate vendor decisions in Discussions.",
    extraDeps: [
      [0, 5, 7],
      [1, 0, 1],
      [1, 1, 9],
      [2, 2, 3],
      [2, 6, 8],
      [3, 1, 2],
      [3, 6, 7],
      [4, 0, 1],
      [5, 3, 5],
    ],
    phases: [
      {
        title: "Phase 1: Event Initiation",
        description: "Define purpose, audience, format, tentative date, and event approval.",
        listName: "Event Foundation",
        milestoneTitle: "Event Approved",
        milestoneDescription: "Initial proposal, audience, and event objectives approved.",
        milestoneOffsetDays: 7,
        tasks: [
          {
            title: "Define event purpose.",
            description: "Clarify the core reason for hosting and the takeaway guests should leave with.",
            priority: "high",
            startOffsetDays: 0,
            dueOffsetDays: 1,
          },
          {
            title: "Identify target audience.",
            description: "Define attendee profile, interests, and expected value proposition.",
            priority: "high",
            startOffsetDays: 1,
            dueOffsetDays: 2,
          },
          {
            title: "Select event format.",
            description: "Choose in-person, virtual, or hybrid format plus session style.",
            priority: "high",
            startOffsetDays: 2,
            dueOffsetDays: 3,
          },
          {
            title: "Define expected attendance.",
            description: "Estimate minimum, target, and capacity limits for planning and catering.",
            priority: "medium",
            startOffsetDays: 2,
            dueOffsetDays: 3,
          },
          {
            title: "Select tentative date.",
            description: "Pick target and backup dates avoiding holidays and competing events.",
            priority: "high",
            startOffsetDays: 3,
            dueOffsetDays: 4,
          },
          {
            title: "Prepare event objectives.",
            description: "Set measurable targets for attendance, engagement, and satisfaction.",
            priority: "high",
            startOffsetDays: 4,
            dueOffsetDays: 5,
          },
          {
            title: "Identify event stakeholders.",
            description: "List sponsors, organizers, partners, approvals, and faculty or leadership contacts.",
            priority: "medium",
            startOffsetDays: 4,
            dueOffsetDays: 6,
          },
          {
            title: "Prepare initial event proposal.",
            description: "Summarize concept, format, date options, and rough budget for approval.",
            priority: "urgent",
            startOffsetDays: 5,
            dueOffsetDays: 7,
          },
        ],
      },
      {
        title: "Phase 2: Planning and Logistics",
        description: "Confirm date, venue/platform, budget, vendors, speakers, and permissions.",
        listName: "Event Planning",
        milestoneTitle: "Event Plan Finalized",
        milestoneDescription: "Venue, budget, schedule, vendors, and permissions locked.",
        milestoneOffsetDays: 21,
        tasks: [
          {
            title: "Finalize event date.",
            description: "Lock the confirmed event date and publish internal planning deadlines.",
            priority: "urgent",
            startOffsetDays: 8,
            dueOffsetDays: 9,
          },
          {
            title: "Select venue or online platform.",
            description: "Evaluate capacity, accessibility, AV, internet, pricing, and backup plans.",
            priority: "urgent",
            startOffsetDays: 9,
            dueOffsetDays: 13,
          },
          {
            title: "Prepare event budget.",
            description: "Itemize venue, AV, catering, promotion, swag, and contingency buffer.",
            priority: "high",
            startOffsetDays: 9,
            dueOffsetDays: 13,
          },
          {
            title: "Identify vendors.",
            description: "Shortlist and gather quotes for catering, staging, printing, or streaming.",
            priority: "medium",
            startOffsetDays: 11,
            dueOffsetDays: 15,
          },
          {
            title: "Prepare event schedule.",
            description: "Draft session timings, breaks, transitions, and buffer slots.",
            priority: "high",
            startOffsetDays: 12,
            dueOffsetDays: 16,
          },
          {
            title: "Invite speakers and guests.",
            description: "Send invitations with topic scope, timings, and response deadline.",
            priority: "high",
            startOffsetDays: 12,
            dueOffsetDays: 17,
            subtasks: [
              {
                title: "Collect speaker bios and session abstracts",
                description: "Request promo-ready assets early for event marketing.",
                startOffsetDays: 15,
                dueOffsetDays: 17,
              },
            ],
          },
          {
            title: "Plan registration process.",
            description: "Choose registration tool, ticket tiers, confirmation emails, and check-in flow.",
            priority: "high",
            startOffsetDays: 14,
            dueOffsetDays: 17,
          },
          {
            title: "Assign event team roles.",
            description: "Assign clear owners for stage, check-in, tech, hospitality, and escalation.",
            priority: "medium",
            startOffsetDays: 15,
            dueOffsetDays: 18,
          },
          {
            title: "Prepare logistics checklist.",
            description: "Track signage, badges, seating, power, water, accessibility, and emergency kit.",
            priority: "medium",
            startOffsetDays: 16,
            dueOffsetDays: 19,
          },
          {
            title: "Confirm required permissions.",
            description: "Secure venue contracts, safety clearances, recording consent, and institutional approvals.",
            priority: "urgent",
            startOffsetDays: 17,
            dueOffsetDays: 21,
          },
        ],
      },
      {
        title: "Phase 3: Marketing and Registration",
        description: "Promote the event, open registration, track signups, and confirm attendees.",
        listName: "Promotion",
        milestoneTitle: "Registration Completed",
        milestoneDescription: "Promotion complete and attendee roster finalized.",
        milestoneOffsetDays: 42,
        tasks: [
          {
            title: "Create event branding.",
            description: "Prepare event title styling, color palette, and reusable slide/banner look.",
            priority: "high",
            startOffsetDays: 22,
            dueOffsetDays: 25,
          },
          {
            title: "Design promotional creatives.",
            description: "Build posters, social tiles, email headers, and speaker spotlight cards.",
            priority: "high",
            startOffsetDays: 24,
            dueOffsetDays: 28,
          },
          {
            title: "Create registration page.",
            description: "Publish agenda, venue/link info, FAQ, and working signup form.",
            priority: "urgent",
            startOffsetDays: 25,
            dueOffsetDays: 29,
          },
          {
            title: "Publish event announcement.",
            description: "Announce registration open across primary channels and partner networks.",
            priority: "high",
            startOffsetDays: 29,
            dueOffsetDays: 30,
          },
          {
            title: "Promote event on social media.",
            description: "Run countdown posts, speaker highlights, and agenda teasers.",
            priority: "medium",
            startOffsetDays: 30,
            dueOffsetDays: 40,
          },
          {
            title: "Send invitations.",
            description: "Email target groups, sponsors, VIPs, and follow-up reminders.",
            priority: "high",
            startOffsetDays: 30,
            dueOffsetDays: 36,
          },
          {
            title: "Track registrations.",
            description: "Monitor signup pace against capacity and adjust promotion if slow.",
            priority: "medium",
            startOffsetDays: 30,
            dueOffsetDays: 41,
          },
          {
            title: "Communicate event details.",
            description: "Send directions, parking/join link, schedule, and accessibility notes.",
            priority: "high",
            startOffsetDays: 39,
            dueOffsetDays: 41,
          },
          {
            title: "Confirm attendees.",
            description: "Send final RSVP check and freeze headcount for logistics and catering.",
            priority: "high",
            startOffsetDays: 40,
            dueOffsetDays: 42,
          },
        ],
      },
      {
        title: "Phase 4: Preparation",
        description: "Verify speakers, venue, AV, decks, vendors, and final readiness.",
        listName: "Pre-Event Readiness",
        milestoneTitle: "Event Ready",
        milestoneDescription: "Dry run and readiness review passed; ready for event day.",
        milestoneOffsetDays: 52,
        tasks: [
          {
            title: "Confirm speakers.",
            description: "Reconfirm arrival times, session length, AV needs, and contact numbers.",
            priority: "high",
            startOffsetDays: 43,
            dueOffsetDays: 46,
          },
          {
            title: "Confirm venue or online setup.",
            description: "Verify room layout, access hours, streaming links, and backup connections.",
            priority: "urgent",
            startOffsetDays: 44,
            dueOffsetDays: 47,
          },
          {
            title: "Verify audio and visual equipment.",
            description: "Test microphones, projectors, lighting, recording, and screen sharing.",
            priority: "urgent",
            startOffsetDays: 47,
            dueOffsetDays: 50,
            subtasks: [
              {
                title: "Test backup mic, adapter, and hotspot",
                description: "Prepare quick recovery gear for common stage failures.",
                startOffsetDays: 48,
                dueOffsetDays: 50,
              },
            ],
          },
          {
            title: "Prepare presentation materials.",
            description: "Collect final slide decks, opening remarks, and moderator prompts.",
            priority: "high",
            startOffsetDays: 46,
            dueOffsetDays: 50,
          },
          {
            title: "Prepare attendee list.",
            description: "Export final check-in list, name badges, and accessibility accommodations.",
            priority: "medium",
            startOffsetDays: 48,
            dueOffsetDays: 50,
          },
          {
            title: "Confirm vendor arrangements.",
            description: "Verify delivery times, invoices, setup contacts, and teardown schedule.",
            priority: "high",
            startOffsetDays: 47,
            dueOffsetDays: 50,
          },
          {
            title: "Assign event-day responsibilities.",
            description: "Distribute run-of-show sheet with exact times, stations, and contacts.",
            priority: "high",
            startOffsetDays: 49,
            dueOffsetDays: 51,
          },
          {
            title: "Conduct final readiness review.",
            description: "Walk through every checklist item and risk contingency with core leads.",
            priority: "urgent",
            startOffsetDays: 51,
            dueOffsetDays: 52,
          },
        ],
      },
      {
        title: "Phase 5: Event Execution",
        description: "Run setup, check-in, sessions, live support, attendance, and feedback.",
        listName: "Event Day",
        milestoneTitle: "Event Completed",
        milestoneDescription: "Live event executed cleanly with attendance and feedback recorded.",
        milestoneOffsetDays: 54,
        tasks: [
          {
            title: "Complete venue or platform setup.",
            description: "Arrange seating, signage, registration desk, AV, and presenter room.",
            priority: "urgent",
            startOffsetDays: 53,
            dueOffsetDays: 53,
          },
          {
            title: "Check registration arrangements.",
            description: "Verify check-in devices/sheets, badges, and help-desk flow before doors open.",
            priority: "urgent",
            startOffsetDays: 53,
            dueOffsetDays: 53,
          },
          {
            title: "Welcome participants.",
            description: "Greet guests, guide seating, and kick off with opening announcements.",
            priority: "high",
            startOffsetDays: 53,
            dueOffsetDays: 54,
          },
          {
            title: "Coordinate speaker sessions.",
            description: "Cue speakers, manage time warnings, mics, and Q&A moderation.",
            priority: "urgent",
            startOffsetDays: 53,
            dueOffsetDays: 54,
          },
          {
            title: "Manage event schedule.",
            description: "Keep sessions, breaks, and transitions running smoothly on time.",
            priority: "high",
            startOffsetDays: 53,
            dueOffsetDays: 54,
          },
          {
            title: "Handle participant questions.",
            description: "Support attendee inquiries, directions, tech issues, and lost items.",
            priority: "medium",
            startOffsetDays: 53,
            dueOffsetDays: 54,
          },
          {
            title: "Resolve operational issues.",
            description: "Respond rapidly to delays, AV hiccups, or vendor surprises.",
            priority: "urgent",
            startOffsetDays: 53,
            dueOffsetDays: 54,
          },
          {
            title: "Collect attendance.",
            description: "Log final checked-in headcount and session participation.",
            priority: "medium",
            startOffsetDays: 53,
            dueOffsetDays: 54,
          },
          {
            title: "Capture event feedback.",
            description: "Share quick survey links or QR codes while the experience is fresh.",
            priority: "high",
            startOffsetDays: 54,
            dueOffsetDays: 54,
          },
        ],
      },
      {
        title: "Phase 6: Post-Event Closure",
        description: "Send follow-ups, review metrics and spend, report results, and archive.",
        listName: "Follow-Up",
        milestoneTitle: "Event Closed",
        milestoneDescription: "Follow-ups delivered, report published, and archive finalized.",
        milestoneOffsetDays: 63,
        tasks: [
          {
            title: "Send thank-you messages.",
            description: "Thank attendees, speakers, sponsors, volunteers, and venue partners.",
            priority: "high",
            startOffsetDays: 55,
            dueOffsetDays: 56,
          },
          {
            title: "Share event materials.",
            description: "Distribute approved slides, recordings, photos, and resource links.",
            priority: "high",
            startOffsetDays: 55,
            dueOffsetDays: 58,
          },
          {
            title: "Collect feedback.",
            description: "Send reminder to close survey responses and consolidate ratings.",
            priority: "medium",
            startOffsetDays: 55,
            dueOffsetDays: 59,
          },
          {
            title: "Review attendance.",
            description: "Compare RSVPs vs actual turnout and identify drop-off insights.",
            priority: "medium",
            startOffsetDays: 57,
            dueOffsetDays: 59,
          },
          {
            title: "Review event expenditure.",
            description: "Reconcile vendor invoices, reimbursements, and final budget variance.",
            priority: "high",
            startOffsetDays: 57,
            dueOffsetDays: 61,
          },
          {
            title: "Prepare event report.",
            description: "Summarize outcomes, feedback themes, attendance, and financial results.",
            priority: "high",
            startOffsetDays: 59,
            dueOffsetDays: 62,
          },
          {
            title: "Document lessons learned.",
            description: "Record logistics, vendor, promotion, and scheduling improvements for next time.",
            priority: "medium",
            startOffsetDays: 60,
            dueOffsetDays: 62,
          },
          {
            title: "Archive event materials.",
            description: "Store final assets, contracts, photos, lists, and report in one archive.",
            priority: "low",
            startOffsetDays: 61,
            dueOffsetDays: 63,
          },
        ],
      },
    ],
  }),
];
