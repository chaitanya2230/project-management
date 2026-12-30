# Workflow: Implement One Feature

Follow this workflow for every feature request.

1. Read `AGENTS.md`, the relevant rules, and `docs/PROJECT_BRIEF.md`.
2. Inspect existing code and identify reusable components/services.
3. Restate the feature, user roles, data touched, and acceptance criteria.
4. Identify security implications and whether a migration is required.
5. List files expected to change. Ask before destructive or broad architectural changes.
6. Implement the smallest complete vertical slice: UI, validation, server/data logic, authorization, and tests.
7. Add loading, empty, success, and error states.
8. Run lint, typecheck, relevant tests, and build. Fix failures caused by the change.
9. Summarize changed files, commands run, results, migration steps, and remaining limitations.
10. Do not mark complete if authorization or acceptance tests are missing.
