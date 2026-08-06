"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { manilaLocalToIso } from "@/lib/dates";

const eventSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(5000).optional().or(z.literal("")),
  location: z.string().trim().max(200).optional().or(z.literal("")),
  starts_at: z.string().min(1),
  ends_at: z.string().optional().or(z.literal("")),
  capacity: z.coerce.number().int().positive().optional().or(z.literal("")),
  visibility: z.enum(["public", "members", "private"]),
  registration_open: z.string().optional(),
  price_pesos: z.coerce.number().min(0).optional().or(z.literal("")),
});

function parseEventForm(formData: FormData) {
  return eventSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    location: formData.get("location"),
    starts_at: formData.get("starts_at"),
    ends_at: formData.get("ends_at"),
    capacity: formData.get("capacity") || "",
    visibility: formData.get("visibility") ?? "public",
    registration_open: formData.get("registration_open") ?? undefined,
    price_pesos: formData.get("price_pesos") || "",
  });
}

/**
 * Returns null on unparseable dates instead of letting Date throw.
 * Form times are Manila wall-clock — never parse them with the server's
 * (UTC) timezone or every event shifts by 8 hours. The row omits
 * church_id: inserts add it, updates never touch it.
 */
function toRow(data: z.infer<typeof eventSchema>) {
  const startsAt = manilaLocalToIso(data.starts_at);
  if (!startsAt) return null;
  let endsAt: string | null = null;
  if (data.ends_at) {
    endsAt = manilaLocalToIso(data.ends_at);
    if (!endsAt) return null;
  }
  return {
    title: data.title,
    description: data.description || null,
    location: data.location || null,
    starts_at: startsAt,
    ends_at: endsAt,
    capacity: typeof data.capacity === "number" ? data.capacity : null,
    visibility: data.visibility,
    registration_open: data.registration_open === "on",
    // money stays in centavos everywhere (spec §8)
    price_cents:
      typeof data.price_pesos === "number"
        ? Math.round(data.price_pesos * 100)
        : 0,
  };
}

export async function createEvent(formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = parseEventForm(formData);
  if (!parsed.success) redirect("/events/new?error=invalid");

  const row = toRow(parsed.data);
  if (!row) redirect("/events/new?error=invalid");

  const { data: event, error } = await supabase
    .from("events")
    .insert({ church_id: churchId, ...row })
    .select("id")
    .single();
  if (error || !event) redirect("/events/new?error=generic");

  revalidatePath("/events");
  redirect(`/events/${event.id}`);
}

export async function updateEvent(eventId: string, formData: FormData) {
  const { supabase } = await requireRole("staff");

  const parsed = parseEventForm(formData);
  if (!parsed.success) redirect(`/events/${eventId}?error=invalid`);

  const updates = toRow(parsed.data);
  if (!updates) redirect(`/events/${eventId}?error=invalid`);

  const { error } = await supabase
    .from("events")
    .update(updates)
    .eq("id", eventId);
  if (error) redirect(`/events/${eventId}?error=generic`);

  revalidatePath(`/events/${eventId}`);
  revalidatePath("/events");
  redirect(`/events/${eventId}?message=saved`);
}

const REGISTRATION_STATUSES = ["confirmed", "waitlist", "cancelled"] as const;

export async function setRegistrationStatus(
  eventId: string,
  registrationId: string,
  status: "confirmed" | "waitlist" | "cancelled",
) {
  // Runtime re-check: server actions are network endpoints, TS types
  // don't constrain what a client can actually send.
  if (!(REGISTRATION_STATUSES as readonly string[]).includes(status)) return;
  const { supabase } = await requireRole("staff");
  await supabase
    .from("event_registrations")
    .update({ status })
    .eq("id", registrationId);
  revalidatePath(`/events/${eventId}`);
}
