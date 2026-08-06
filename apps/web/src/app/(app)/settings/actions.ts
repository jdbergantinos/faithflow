"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";

const settingsSchema = z.object({
  name: z.string().trim().min(2).max(120),
  address: z.string().trim().max(200).optional().or(z.literal("")),
  city: z.string().trim().max(120).optional().or(z.literal("")),
  province: z.string().trim().max(120).optional().or(z.literal("")),
  livestream_url: z.url().optional().or(z.literal("")),
});

export async function updateSettings(formData: FormData) {
  const { supabase, churchId } = await requireRole("admin");

  const parsed = settingsSchema.safeParse({
    name: formData.get("name"),
    address: formData.get("address"),
    city: formData.get("city"),
    province: formData.get("province"),
    livestream_url: formData.get("livestream_url"),
  });
  if (!parsed.success) redirect("/settings?error=invalid");

  const { data: church } = await supabase
    .from("churches")
    .select("settings")
    .eq("id", churchId)
    .single();
  const settings = (church?.settings ?? {}) as Record<string, unknown>;
  const publicSettings = (settings.public ?? {}) as Record<string, unknown>;

  await supabase
    .from("churches")
    .update({
      name: parsed.data.name,
      address: parsed.data.address || null,
      city: parsed.data.city || null,
      province: parsed.data.province || null,
      settings: {
        ...settings,
        public: {
          ...publicSettings,
          livestream_url: parsed.data.livestream_url || null,
        },
      },
    })
    .eq("id", churchId);

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  redirect("/settings?message=saved");
}
