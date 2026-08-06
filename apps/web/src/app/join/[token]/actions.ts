"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { rateLimitOk } from "@/lib/rate-limit";
import { siteOrigin } from "@/lib/redirects";

const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(8),
});

/** Signed-in user accepts the invite: membership + person link via RPC. */
export async function acceptInvite(token: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/join/${token}`)}`);

  const { error } = await supabase.rpc("claim_invite", { p_token: token });
  if (error) redirect(`/join/${token}?error=claim`);

  // pick up the new church_id claim before the portal reads it
  await supabase.auth.refreshSession();
  redirect("/me");
}

/** New member creates a login from the invite page; confirmation email
 *  routes them back here to accept. */
export async function inviteSignUp(token: string, formData: FormData) {
  const base = `/join/${token}`;

  if (!(await rateLimitOk("invite-signup", 5, 300_000))) {
    redirect(`${base}?error=rate`);
  }
  // Explicit, logged consent to the Terms + Privacy Policy (DPA 2012).
  if (formData.get("agree") !== "on") redirect(`${base}?error=terms`);

  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) redirect(`${base}?error=credentials`);

  const supabase = await createClient();
  const origin = await siteOrigin();
  const { error } = await supabase.auth.signUp({
    ...parsed.data,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(base)}`,
    },
  });
  if (error) redirect(`${base}?error=generic`);

  redirect(`${base}?message=confirm-email`);
}
