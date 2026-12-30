# Free-Tier and Deployment Rules

- Target $0 initial cost. Do not activate billing, paid plans, paid add-ons, or paid model APIs without explicit approval.
- Verify current provider pricing, quotas, fair-use rules, and commercial-use terms at deployment time.
- Use provider subdomains initially; custom domains may cost money.
- Set usage alerts or limits where available.
- Keep file uploads and AI calls optional until quota and cost behavior are understood.
- Current dev setup uses one free hosted Supabase development project (`npm` package manager); keep SQL migrations and a safe comment-only `seed.sql` ready so work can move to local Docker later if needed.
- Before production, document backups, restore approach, environment variables, and deployment rollback.
- Re-check whether the selected free hosting plan permits the intended use, especially if the product becomes commercial.
