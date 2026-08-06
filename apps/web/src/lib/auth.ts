import { redirect } from "next/navigation";
import {
  ADMIN_ROLES,
  roleAtLeast,
  type ChurchRole,
} from "@faithflow/core";
import { createClient } from "@/lib/supabase/server";

export interface ActiveChurch {
  churchId: string;
  role: ChurchRole;
}

/** Current user or redirect to /login. */
export async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

/**
 * Reads the active church from the JWT claims injected by the
 * custom_access_token_hook. Returns null when the user has no
 * active membership yet (fresh signup → onboarding).
 */
export async function getActiveChurch(): Promise<ActiveChurch | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as
    | { church_id?: string; church_role?: ChurchRole }
    | undefined;
  if (!claims?.church_id || !claims.church_role) return null;
  return { churchId: claims.church_id, role: claims.church_role };
}

/** User + active church, redirecting to /onboarding when none. */
export async function requireChurch() {
  const { supabase, user } = await requireUser();
  const active = await getActiveChurch();
  if (!active) redirect("/onboarding");
  return { supabase, user, ...active };
}

/** Role gate for admin-only routes. Redirects members to the dashboard. */
export async function requireRole(minimum: ChurchRole) {
  const ctx = await requireChurch();
  if (!roleAtLeast(ctx.role, minimum)) redirect("/dashboard");
  return ctx;
}

export function isAdminRole(role: ChurchRole) {
  return ADMIN_ROLES.includes(role);
}
