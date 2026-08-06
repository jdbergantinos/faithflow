-- ============================================================
-- 0006 Hardening (from security advisors after first deploy)
-- ============================================================

-- Supabase's ALTER DEFAULT PRIVILEGES grants execute on new functions to
-- anon/authenticated directly, so revoking from PUBLIC wasn't enough.
revoke execute on function public.seed_church_defaults(uuid) from authenticated, anon;

-- Pin search_path on functions flagged by the linter (all references in
-- their bodies are schema-qualified or pg_catalog built-ins).
alter function public.set_updated_at() set search_path = '';
alter function public.current_church_id() set search_path = '';
alter function public.current_church_role() set search_path = '';
alter function public.is_church_admin() set search_path = '';
alter function public.is_church_staff() set search_path = '';
alter function public.discipleship_descendants(uuid) set search_path = '';

-- Note: pg_trgm lives in public (extension_in_public WARN) — accepted for
-- now; moving it after indexes exist is more disruptive than the risk.
