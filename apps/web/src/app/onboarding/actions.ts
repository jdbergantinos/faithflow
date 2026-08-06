"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const churchSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    .max(60)
    .optional()
    .or(z.literal("")),
  city: z.string().trim().max(120).optional().or(z.literal("")),
  province: z.string().trim().max(120).optional().or(z.literal("")),
});

function slugify(name: string) {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .slice(0, 60)
    .replace(/^-+|-+$/g, "");
}

export async function createChurch(formData: FormData) {
  const parsed = churchSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
    city: formData.get("city"),
    province: formData.get("province"),
  });
  if (!parsed.success) redirect("/onboarding?error=invalid");

  const { name, slug, city, province } = parsed.data;
  const finalSlug = slug || slugify(name);
  if (!finalSlug) redirect("/onboarding?error=invalid");

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_church", {
    p_name: name,
    p_slug: finalSlug,
    p_city: city || undefined,
    p_province: province || undefined,
  });

  if (error) {
    if (error.code === "23505") redirect("/onboarding?error=slug-taken");
    redirect("/onboarding?error=generic");
  }

  // Refresh so the new church_id claim from the access token hook lands
  // in the session cookie before the dashboard reads it.
  await supabase.auth.refreshSession();

  redirect("/dashboard");
}
