"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";

const serviceSchema = z.object({
  title: z.string().trim().min(1).max(200),
  service_date: z.iso.date(),
  service_time: z.string().trim().max(20).optional().or(z.literal("")),
  series: z.string().trim().max(120).optional().or(z.literal("")),
});

export async function createService(formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = serviceSchema.safeParse({
    title: formData.get("title"),
    service_date: formData.get("service_date"),
    service_time: formData.get("service_time"),
    series: formData.get("series"),
  });
  if (!parsed.success) redirect("/worship?error=invalid");

  const { data: service, error } = await supabase
    .from("services")
    .insert({
      church_id: churchId,
      title: parsed.data.title,
      service_date: parsed.data.service_date,
      service_time: parsed.data.service_time || null,
      series: parsed.data.series || null,
    })
    .select("id")
    .single();
  if (error || !service) redirect("/worship?error=generic");

  revalidatePath("/worship");
  redirect(`/worship/${service.id}`);
}

const planItemSchema = z.object({
  title: z.string().trim().min(1).max(200),
  type: z.enum(["song", "announcement", "message", "prayer", "custom"]),
  duration_minutes: z.coerce.number().int().min(0).max(240).optional().or(z.literal("")),
  song_id: z.string().optional().or(z.literal("")),
});

export async function addPlanItem(serviceId: string, formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = planItemSchema.safeParse({
    title: formData.get("title"),
    type: formData.get("type") ?? "custom",
    duration_minutes: formData.get("duration_minutes") || "",
    song_id: formData.get("song_id"),
  });
  if (!parsed.success) redirect(`/worship/${serviceId}?error=invalid`);

  const { data: last } = await supabase
    .from("service_plan_items")
    .select("sort_order")
    .eq("service_id", serviceId)
    .order("sort_order", { ascending: false })
    .limit(1);
  const nextOrder = (last?.[0]?.sort_order ?? 0) + 1;

  await supabase.from("service_plan_items").insert({
    church_id: churchId,
    service_id: serviceId,
    sort_order: nextOrder,
    type: parsed.data.type,
    title: parsed.data.title,
    duration_seconds:
      typeof parsed.data.duration_minutes === "number"
        ? parsed.data.duration_minutes * 60
        : null,
    song_id: parsed.data.song_id || null,
  });

  revalidatePath(`/worship/${serviceId}`);
  redirect(`/worship/${serviceId}`);
}

export async function removePlanItem(serviceId: string, itemId: string) {
  const { supabase } = await requireRole("staff");
  await supabase.from("service_plan_items").delete().eq("id", itemId);
  revalidatePath(`/worship/${serviceId}`);
}

const songSchema = z.object({
  title: z.string().trim().min(1).max(200),
  artist: z.string().trim().max(120).optional().or(z.literal("")),
  default_key: z.string().trim().max(10).optional().or(z.literal("")),
  ccli_number: z.string().trim().max(20).optional().or(z.literal("")),
});

export async function addSong(formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = songSchema.safeParse({
    title: formData.get("title"),
    artist: formData.get("artist"),
    default_key: formData.get("default_key"),
    ccli_number: formData.get("ccli_number"),
  });
  if (!parsed.success) redirect("/worship?error=invalid");

  const bpmRaw = Number(formData.get("bpm"));
  const { error } = await supabase.from("songs").insert({
    church_id: churchId,
    title: parsed.data.title,
    artist: parsed.data.artist || null,
    default_key: parsed.data.default_key || null,
    ccli_number: parsed.data.ccli_number || null,
    bpm: Number.isFinite(bpmRaw) && bpmRaw > 0 ? Math.round(bpmRaw) : null,
  });
  if (error) redirect("/worship?error=generic");

  revalidatePath("/worship");
  redirect("/worship");
}
