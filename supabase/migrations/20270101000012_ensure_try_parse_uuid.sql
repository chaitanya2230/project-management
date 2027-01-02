-- Forward-only idempotent fix: ensures private.try_parse_uuid(text) exists
-- for environments where 20261230000006_collaboration.sql was applied before
-- commit e488654 added private.try_parse_uuid(text) (required by
-- public.create_project_from_template() in 20261231000009_project_templates_ext.sql).
-- Safe to re-run; performs zero destructive changes or data mutations.

CREATE OR REPLACE FUNCTION private.try_parse_uuid(value text)
RETURNS uuid
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
BEGIN
  IF value IS NULL OR value !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN NULL;
  END IF;
  RETURN value::uuid;
END;
$$;

REVOKE ALL ON FUNCTION private.try_parse_uuid(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.try_parse_uuid(text) TO authenticated;
