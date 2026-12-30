# TeamBoard — Authentication Design

> **Status:** Phase 0 Draft — Pending User Approval  
> **Provider:** Supabase Auth (email & password) with `@supabase/ssr` cookie-based sessions

---

## 1. Guiding Principles

- Use **Supabase Auth** directly — never build custom password hashing, salt management, or JWT signing.
- Use **`@supabase/ssr`** for HTTP cookie session persistence across Next.js Server Components, Server Actions, Route Handlers, and the session-refresh proxy/middleware.
- Always verify the user on the server with **`supabase.auth.getUser()`** (which validates the JWT against Supabase Auth) — **never trust `getSession()` alone** for authorization decisions.
- Create **`public.profiles`** in Phase 2 (Authentication phase) with RLS enabled immediately and **without storing `email`**.

---

## 2. Authentication Flows

### 2.1 Sign Up Flow

```mermaid
sequenceDiagram
  actor User
  participant Page as /signup (Server Action)
  participant Auth as Supabase Auth
  participant DB as PostgreSQL Trigger

  User->>Page: Submit display_name, email, password
  Page->>Page: Zod validate (name length, email format, password >= 8 chars)
  Page->>Auth: signUp({ email, password, options: { data: { display_name }, emailRedirectTo } })
  Auth-->>DB: INSERT auth.users
  DB->>DB: SECURITY DEFINER trigger inserts public.profiles(id, display_name)
  alt Email confirmation enabled (recommended)
    Auth-->>Page: Session pending confirmation
    Page-->>User: Show neutral "Check your email" screen
  else Auto-confirm (only if toggled for dev testing)
    Auth-->>Page: Session cookies set
    Page-->>User: Redirect to validated relative next path or /workspaces/new
  end
```

### 2.2 Sign In Flow
1. User submits email & password to Server Action.
2. Zod checks non-empty valid formats.
3. Calls `supabase.auth.signInWithPassword`.
4. On failure: always return generic `"Invalid email or password."` (prevents user enumeration).
5. On success: validate optional `?next=` parameter using `safeRedirectPath(next)` — **allow only relative paths starting with `/` and not `//`** — then redirect (e.g., returning to `/invite/<token>` or `/workspaces/[id]/dashboard`).

### 2.3 Sign Out Flow
1. User clicks **Sign out** → Server Action calls `supabase.auth.signOut()` (clears cookies & revokes refresh token).
2. Redirects to `/login`.

### 2.4 Password Recovery Flow

```mermaid
sequenceDiagram
  actor User
  participant Forgot as /forgot-password
  participant Auth as Supabase Auth
  participant CB as /auth/callback
  participant Reset as /reset-password

  User->>Forgot: Enter email address
  Forgot->>Auth: resetPasswordForEmail(email, { redirectTo: appUrl + '/auth/callback?next=/reset-password' })
  Forgot-->>User: ALWAYS show same neutral confirmation message
  User->>CB: Click emailed recovery link (?code=...)
  CB->>Auth: exchangeCodeForSession(code)
  CB-->>Reset: Redirect to /reset-password with recovery session cookie
  User->>Reset: Enter + confirm new password
  Reset->>Auth: updateUser({ password })
  Reset-->>User: Password updated -> redirect to /dashboard (or /login)
```

- **Expiry / tampered link:** `/auth/callback` catches exchange errors and redirects to `/forgot-password?error=invalid_link` with a clear retry banner.
- **Free-tier email note:** Supabase's built-in email sender is strictly rate-limited (intended for dev/testing). Keep email flows batched in dev; ask before enabling any external/paid email service.

---

## 3. Supabase Client Helpers (`src/lib/supabase/`)

| File | Environment | Purpose | Key Used |
| --- | --- | --- | --- |
| `client.ts` | Client Components only (rarely needed) | `createBrowserClient` for limited client interactions | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| `server.ts` | Server Components, Server Actions, Route Handlers | `createServerClient` reading/writing Next.js cookies | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| `proxy.ts` | Next.js Middleware / Proxy | Refreshes expiring auth cookies and redirects guests from protected routes | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |

*No `SUPABASE_SERVICE_ROLE_KEY` client is created for normal app code.*

---

## 4. Protected Route Rules

- **Public routes:** `/`, `/login`, `/signup`, `/forgot-password`, `/auth/callback`, `/invite/[token]` (renders preview only when safe; redirects to login to join).
- **Protected routes (require valid `getUser()`):** `/workspaces/**`, `/settings/**`, `/reset-password` (requires recovery session).
- Defense in depth: both middleware/proxy **and** every Server Component layout / Server Action verify `getUser()`.

---

## 5. Security Checklist for Phase 2 Implementation

- [ ] `safeRedirectPath()` unit-tested against `https://evil.example`, `//evil.example`, `javascript:...`, backslash tricks (`/\evil.example`), and encoded variants.
- [ ] Passwords and auth tokens never logged in `console.log` or error payloads.
- [ ] Supabase Auth Dashboard redirect allow-list restricted to `http://localhost:3000/**` (and exact preview/prod domain once deployed).
- [ ] `public.profiles` RLS enabled in the very first migration; `email` column absent.
- [ ] Generic error messages on login, signup (where possible), and password recovery.
- [ ] Invite return URL preserved safely across `/invite/[token]` → `/signup` or `/login` → `/invite/[token]`.
