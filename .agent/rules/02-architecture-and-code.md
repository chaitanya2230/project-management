# Architecture and Code Rules

- Follow the existing framework and folder conventions; do not introduce a second backend or ORM without approval.
- Keep UI components separate from data access and business logic.
- Use TypeScript types for domain entities and API results.
- Prefer server-side data access for privileged operations.
- Centralize validation and authorization rather than duplicating checks in UI components.
- Use database migrations for schema changes; never silently reset a shared database.
- Add indexes and constraints for common lookups and data integrity.
- Avoid N+1 queries and unbounded list loading; use pagination for growing collections.
- Do not fabricate environment values. Document missing configuration.
