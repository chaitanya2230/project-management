-- TeamBoard Phase 3 Migration 2: Single-use, 7-day copyable workspace_invites,
-- hashed tokens only, strict RLS, and locked atomic preview/accept RPCs.
-- Status: LOCAL FILE ONLY — NOT executed against any hosted database.
-- Prerequisites: 20261230000001_auth_profiles.sql, 20261230000002_workspaces_and_roles.sql

-- 1. Table -------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.workspace_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member', 'viewer')),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  max_uses integer NOT NULL DEFAULT 1 CHECK (max_uses = 1),
  use_count integer NOT NULL DEFAULT 0 CHECK (use_count >= 0 AND use_count <= max_uses),
  revoked_at timestamptz,
  CONSTRAINT workspace_invites_expiry_window CHECK (
    expires_at = created_at + interval '7 days'
  )
);

CREATE INDEX IF NOT EXISTS idx_workspace_invites_workspace_created
  ON public.workspace_invites (workspace_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_workspace_invites_active_expiry
  ON public.workspace_invites (workspace_id, expires_at)
  WHERE revoked_at IS NULL AND use_count < max_uses;

-- 2. Immutability Trigger -----------------------------------------------------

CREATE OR REPLACE FUNCTION private.prevent_invite_immutable_edits()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.id <> OLD.id
    OR NEW.workspace_id <> OLD.workspace_id
    OR NEW.token_hash <> OLD.token_hash
    OR NEW.role <> OLD.role
    OR NEW.created_by IS DISTINCT FROM OLD.created_by
    OR NEW.created_at <> OLD.created_at
    OR NEW.expires_at <> OLD.expires_at
    OR NEW.max_uses <> OLD.max_uses THEN
    RAISE EXCEPTION 'Invite metadata is immutable; revoke and create a new invite instead';
  END IF;

  IF OLD.revoked_at IS NOT NULL AND NEW.revoked_at IS DISTINCT FROM OLD.revoked_at THEN
    RAISE EXCEPTION 'Revoked invites cannot be re-enabled';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.prevent_invite_immutable_edits() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS workspace_invites_prevent_immutable_edits ON public.workspace_invites;
CREATE TRIGGER workspace_invites_prevent_immutable_edits
  BEFORE UPDATE ON public.workspace_invites
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_invite_immutable_edits();

-- 3. Row Level Security & Column-Level Least-Privilege Grants -----------------
-- Note: token_hash is intentionally excluded from authenticated SELECT grants.

ALTER TABLE public.workspace_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.workspace_invites FROM PUBLIC, anon, authenticated;

GRANT SELECT (
  id,
  workspace_id,
  role,
  created_by,
  created_at,
  expires_at,
  max_uses,
  use_count,
  revoked_at
) ON public.workspace_invites TO authenticated;

GRANT INSERT (
  workspace_id,
  token_hash,
  role,
  created_by,
  max_uses
) ON public.workspace_invites TO authenticated;

GRANT UPDATE (revoked_at) ON public.workspace_invites TO authenticated;

-- No DELETE grant: invites are soft-revoked only.

DROP POLICY IF EXISTS workspace_invites_select_policy ON public.workspace_invites;
CREATE POLICY workspace_invites_select_policy
  ON public.workspace_invites
  FOR SELECT
  TO authenticated
  USING (
    private.has_workspace_role(workspace_id, ARRAY['owner'])
    OR (
      private.has_workspace_role(workspace_id, ARRAY['admin'])
      AND role IN ('member', 'viewer')
    )
  );

DROP POLICY IF EXISTS workspace_invites_insert_policy ON public.workspace_invites;
CREATE POLICY workspace_invites_insert_policy
  ON public.workspace_invites
  FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND max_uses = 1
    AND use_count = 0
    AND revoked_at IS NULL
    AND (
      (
        private.has_workspace_role(workspace_id, ARRAY['owner'])
        AND role IN ('admin', 'member', 'viewer')
      )
      OR (
        private.has_workspace_role(workspace_id, ARRAY['admin'])
        AND role IN ('member', 'viewer')
      )
    )
  );

DROP POLICY IF EXISTS workspace_invites_revoke_policy ON public.workspace_invites;
CREATE POLICY workspace_invites_revoke_policy
  ON public.workspace_invites
  FOR UPDATE
  TO authenticated
  USING (
    revoked_at IS NULL
    AND (
      private.has_workspace_role(workspace_id, ARRAY['owner'])
      OR (
        private.has_workspace_role(workspace_id, ARRAY['admin'])
        AND role IN ('member', 'viewer')
      )
    )
  )
  WITH CHECK (
    revoked_at IS NOT NULL
    AND (
      private.has_workspace_role(workspace_id, ARRAY['owner'])
      OR (
        private.has_workspace_role(workspace_id, ARRAY['admin'])
        AND role IN ('member', 'viewer')
      )
    )
  );

-- 4. Atomic Invite Preview & Acceptance RPCs ----------------------------------

CREATE OR REPLACE FUNCTION public.preview_workspace_invite(p_token_hash text)
RETURNS TABLE (
  status text,
  workspace_name text,
  invited_role text,
  expires_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_invite record;
  v_already_member boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RETURN QUERY SELECT 'invalid'::text, NULL::text, NULL::text, NULL::timestamptz;
    RETURN;
  END IF;

  SELECT wi.workspace_id, wi.role, wi.expires_at, wi.max_uses, wi.use_count, wi.revoked_at, w.name
  INTO v_invite
  FROM public.workspace_invites wi
  INNER JOIN public.workspaces w ON w.id = wi.workspace_id
  WHERE wi.token_hash = p_token_hash;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'invalid'::text, NULL::text, NULL::text, NULL::timestamptz;
    RETURN;
  END IF;

  IF v_invite.revoked_at IS NOT NULL THEN
    RETURN QUERY SELECT 'revoked'::text, NULL::text, NULL::text, NULL::timestamptz;
    RETURN;
  END IF;

  IF v_invite.use_count >= v_invite.max_uses THEN
    RETURN QUERY SELECT 'used'::text, NULL::text, NULL::text, NULL::timestamptz;
    RETURN;
  END IF;

  IF v_invite.expires_at <= now() THEN
    RETURN QUERY SELECT 'expired'::text, NULL::text, NULL::text, NULL::timestamptz;
    RETURN;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = v_invite.workspace_id
      AND wm.user_id = v_uid
  ) INTO v_already_member;

  IF v_already_member THEN
    RETURN QUERY SELECT 'already_member'::text, v_invite.name, v_invite.role, v_invite.expires_at;
    RETURN;
  END IF;

  RETURN QUERY SELECT 'valid'::text, v_invite.name, v_invite.role, v_invite.expires_at;
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_workspace_invite(p_token_hash text)
RETURNS TABLE (
  status text,
  workspace_id uuid,
  role text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_invite public.workspace_invites;
  v_existing_role text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RETURN QUERY SELECT 'invalid'::text, NULL::uuid, NULL::text;
    RETURN;
  END IF;

  -- Lock row FOR UPDATE to prevent concurrent acceptance of single-use invite.
  SELECT * INTO v_invite
  FROM public.workspace_invites wi
  WHERE wi.token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'invalid'::text, NULL::uuid, NULL::text;
    RETURN;
  END IF;

  IF v_invite.revoked_at IS NOT NULL THEN
    RETURN QUERY SELECT 'revoked'::text, NULL::uuid, NULL::text;
    RETURN;
  END IF;

  IF v_invite.use_count >= v_invite.max_uses THEN
    RETURN QUERY SELECT 'used'::text, NULL::uuid, NULL::text;
    RETURN;
  END IF;

  IF v_invite.expires_at <= now() THEN
    RETURN QUERY SELECT 'expired'::text, NULL::uuid, NULL::text;
    RETURN;
  END IF;

  SELECT wm.role INTO v_existing_role
  FROM public.workspace_members wm
  WHERE wm.workspace_id = v_invite.workspace_id
    AND wm.user_id = v_uid;

  -- Existing members keep their current role without burning the single-use link.
  IF FOUND THEN
    RETURN QUERY SELECT 'already_member'::text, v_invite.workspace_id, v_existing_role;
    RETURN;
  END IF;

  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (v_invite.workspace_id, v_uid, v_invite.role);

  UPDATE public.workspace_invites
  SET use_count = v_invite.use_count + 1
  WHERE id = v_invite.id;

  RETURN QUERY SELECT 'accepted'::text, v_invite.workspace_id, v_invite.role;
END;
$$;

REVOKE ALL ON FUNCTION public.preview_workspace_invite(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.accept_workspace_invite(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.preview_workspace_invite(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_workspace_invite(text) TO authenticated;
