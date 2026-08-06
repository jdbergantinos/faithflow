import { PLAN_LIMITS, type Plan } from "@faithflow/core";
import type { createClient } from "@/lib/supabase/server";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Plan-limit enforcement (spec §6/§7 Phase 4): free churches cap at 150
 * active people, etc. Returns the cap when adding `adding` people would
 * exceed it, null when fine.
 */
export async function peopleCapExceeded(
  supabase: ServerClient,
  churchId: string,
  adding = 1,
): Promise<number | null> {
  const { data: church } = await supabase
    .from("churches")
    .select("plan")
    .eq("id", churchId)
    .single();
  const plan = (church?.plan ?? "free") as Plan;
  const cap = PLAN_LIMITS[plan].people;
  if (cap === null) return null;

  // RLS already scopes this, but filter explicitly so both queries in
  // this function follow the same rule (and callers can't be surprised).
  const { count } = await supabase
    .from("people")
    .select("id", { count: "exact", head: true })
    .eq("church_id", churchId)
    .is("archived_at", null);
  if ((count ?? 0) + adding > cap) return cap;
  return null;
}
