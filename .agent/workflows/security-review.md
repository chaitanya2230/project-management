# Workflow: Security Review

Review the current implementation as if it will hold private team and project data.

Checklist:
- Identify all exposed tables, storage buckets, server actions, API routes, and privileged operations.
- Confirm RLS is enabled on every exposed tenant-owned table.
- Inspect SELECT, INSERT, UPDATE, and DELETE policies independently.
- Verify workspace membership and project membership checks.
- Confirm user/role/workspace IDs are derived from a trusted session or verified server-side.
- Search for service-role keys or secrets in client bundles, source files, logs, and Git history.
- Verify file uploads are private, size-limited, type-checked, and authorization-protected.
- Test two separate accounts and attempt cross-workspace access.
- Check validation, rate limiting, error messages, and sensitive logging.
- Run relevant automated tests.

Report findings by severity (Critical, High, Medium, Low), evidence, affected files/policies, and recommended fix. Do not claim security is guaranteed; describe what was and was not tested.
