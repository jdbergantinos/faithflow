"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const sermonSchema = z.object({
  title: z.string().trim().min(2).max(200),
  speaker: z.string().trim().max(120).optional().or(z.literal("")),
  preached_on: z.iso.date(),
  series: z.string().trim().max(120).optional().or(z.literal("")),
  video_url: z.url().optional().or(z.literal("")),
  passage: z.string().trim().max(120).optional().or(z.literal("")),
  description: z.string().trim().max(5000).optional().or(z.literal("")),
});

export async function createSermon(formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = sermonSchema.safeParse({
    title: formData.get("title"),
    speaker: formData.get("speaker"),
    preached_on: formData.get("preached_on"),
    series: formData.get("series"),
    video_url: formData.get("video_url"),
    passage: formData.get("passage"),
    description: formData.get("description"),
  });
  if (!parsed.success) redirect("/sermons?error=invalid");

  const { error } = await supabase.from("sermons").insert({
    church_id: churchId,
    title: parsed.data.title,
    speaker: parsed.data.speaker || null,
    preached_on: parsed.data.preached_on,
    series: parsed.data.series || null,
    video_url: parsed.data.video_url || null,
    passage: parsed.data.passage || null,
    description: parsed.data.description || null,
  });
  if (error) redirect("/sermons?error=generic");

  revalidatePath("/sermons");
  redirect("/sermons");
}

export async function deleteSermon(sermonId: string) {
  const { supabase, churchId, user } = await requireRole("staff");
  await supabase.from("sermons").delete().eq("id", sermonId);
  await logAudit(supabase, {
    churchId,
    userId: user.id,
    action: "sermon.delete",
    entity: "sermon",
    entityId: sermonId,
  });
  revalidatePath("/sermons");
}
