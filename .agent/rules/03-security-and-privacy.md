# Security and Privacy Rules

- Every tenant-owned record must be associated with a workspace or another explicit owner boundary.
- Every read, insert, update, and delete must verify authorization.
- Enable RLS on exposed Supabase tables and write policies for each operation.
- Test at least two users in separate workspaces; verify cross-workspace reads and writes fail.
- Validate workspace membership server-side; never trust a client-supplied role or owner ID.
- Keep teammate emails private (do not store `email` in `public.profiles` or return emails in member lists during MVP).
- Store only SHA-256 hashes of invite tokens (single-use, 7-day expiry, never `owner`); use `Referrer-Policy: no-referrer` and `no-store` on `/invite/[token]`.
- Never run destructive resets against the shared hosted Supabase dev database.
- Keep service-role keys server-only.
- Store uploaded files privately, limit size and allowed content types, and use authorized access URLs.
- Avoid logging tokens, passwords, private content, or unnecessary personal information.
- Ask before adding analytics, tracking, or external AI services that transmit user content.
