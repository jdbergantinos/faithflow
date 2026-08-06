"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { rateLimitOk } from "@/lib/rate-limit";
import { safeInternalPath, siteOrigin } from "@/lib/redirects";

const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(8),
});

export async function signIn(formData: FormData) {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) redirect("/login?error=credentials");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) redirect("/login?error=credentials");

  // Land on the page the proxy bounced the user away from, if any.
  redirect(safeInternalPath(String(formData.get("next") ?? "")));
}

export async function signUp(formData: FormData) {
  // Explicit, logged consent to the Terms + Privacy Policy (DPA 2012).
  if (formData.get("agree") !== "on") redirect("/signup?error=terms");

  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) redirect("/signup?error=credentials");

  const supabase = await createClient();
  const origin = await siteOrigin();
  const { error } = await supabase.auth.signUp({
    ...parsed.data,
    options: { emailRedirectTo: `${origin}/auth/callback?next=/onboarding` },
  });
  if (error) redirect("/signup?error=generic");

  redirect("/signup?message=confirm-email");
}

export async function sendMagicLink(formData: FormData) {
  // Each call sends a real email — throttle scripted abuse.
  if (!(await rateLimitOk("magic-link", 3, 300_000))) {
    redirect("/login?error=rate");
  }

  const email = z.email().safeParse(formData.get("email"));
  if (!email.success) redirect("/login?error=credentials");

  const supabase = await createClient();
  const origin = await siteOrigin();
  const next = safeInternalPath(String(formData.get("next") ?? ""));
  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) redirect("/login?error=generic");

  redirect("/login?message=magic-link-sent");
}
