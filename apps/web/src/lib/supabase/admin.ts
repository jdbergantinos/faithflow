import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@faithflow/db";

/**
 * Service-role client — bypasses RLS. Server-only, and only for flows that
 * genuinely have no user session (public proof uploads, cron runners).
 * Everything user-facing goes through the RLS-scoped server client.
 */
export function createAdminClient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}
