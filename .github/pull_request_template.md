## Summary

<!-- Briefly describe what this PR does and which Phase / milestone it belongs to. -->

- Phase / Milestone:
- Related issue / doc:

## Changes Made

- 

## Type of Change

- [ ] Feature (`feat`)
- [ ] Bug fix (`fix`)
- [ ] Database migration (`db`) — *single-author lock claimed?*
- [ ] Security hardening (`sec`)
- [ ] Documentation (`docs`)
- [ ] Refactor / chore (`refactor` / `chore`)

## Security & Tenancy Checklist

- [ ] No secrets, tokens, `.env*` files, or `SUPABASE_SERVICE_ROLE_KEY` exposed or committed.
- [ ] Server-side session check uses `supabase.auth.getUser()` (never trusts client user ID or role).
- [ ] Authorization enforced server-side **and** via PostgreSQL RLS (`SELECT`/`INSERT`/`UPDATE`/`DELETE`).
- [ ] `viewer` role remains strictly read-only.
- [ ] Teammate emails are **not** exposed in queries or UI.
- [ ] If a migration is included: RLS enabled, `anon` revoked, indexes/FKs added, never modifies an already-merged migration, `src/types/database.ts` updated.
- [ ] Free-tier policy respected (no paid plan/API/billing added without approval).

## Checks Run (Paste Real Results)

- `npm run lint`: 
- `npm run typecheck`: 
- `npm test`: 
- `npm run build`: 
- RLS / manual multi-account checks (if applicable): 

## Screenshots / Notes (UI Changes)

<!-- Include desktop & mobile screenshots for UI changes, or state N/A. -->
