# Workflow: Free-Tier Deployment

1. Inspect the app's actual framework, build command, and required environment variables.
2. Confirm the chosen hosting and database free plans still exist and permit the intended usage. Do not rely on stale pricing assumptions.
3. Ask before enabling billing, paid usage, paid add-ons, or commercial plans.
4. Ensure `.env.local`, credentials, and service-role keys are ignored by Git.
5. Confirm `.env.example` contains names and safe placeholders only.
6. Apply migrations to the intended Supabase project; do not reset production data.
7. Verify RLS policies and cross-workspace tests before public access.
8. Configure environment variables in the hosting dashboard using the correct public/private exposure.
9. Deploy a preview first. Test registration, login, workspace creation, project/task CRUD, and authorization.
10. Check logs, quotas, storage, bandwidth, and build limits.
11. Promote to production only after checks pass.
12. Document the deployed URL, setup steps, known limits, backup/restore approach, and rollback steps. Never print secrets in the report.
