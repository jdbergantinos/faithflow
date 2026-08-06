import type { createClient } from "@/lib/supabase/server";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Audit trail for sensitive actions (spec guardrails: giving edits,
 * exports, deletions). One shared writer so every module logs the same
 * shape. Best-effort by design: an audit failure never blocks the action
 * itself, though RLS still guarantees rows stay within the church.
 */
export async function logAudit(
  supabase: ServerClient,
  entry: {
    churchId: string;
    userId: string;
    /** dot-scoped verb, e.g. "donation.confirm", "people.export" */
    action: string;
    /** what kind of thing was touched, e.g. "donation", "person" */
    entity: string;
    /** id of the touched row; "-" for bulk actions like exports */
    entityId: string;
    details?: Record<string, unknown>;
  },
) {
  await supabase.from("audit_log").insert({
    church_id: entry.churchId,
    actor_user_id: entry.userId,
    action: entry.action,
    entity: entry.entity,
    entity_id: entry.entityId,
    details: (entry.details ?? {}) as never,
  });
}
