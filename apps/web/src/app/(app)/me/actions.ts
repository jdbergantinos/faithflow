"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { normalizePhonePH } from "@faithflow/core";
import { requireChurch } from "@/lib/auth";

const profileSchema = z.object({
  nickname: z.string().trim().max(40).optional().or(z.literal("")),
  email: z.email().optional().or(z.literal("")),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  birthdate: z.iso.date().optional().or(z.literal("")),
});

/** Members may edit their own contact details (RLS: people_self_update). */
export async function updateMyProfile(personId: string, formData: FormData) {
  const { supabase } = await requireChurch();

  const parsed = profileSchema.safeParse({
    nickname: formData.get("nickname"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    birthdate: formData.get("birthdate"),
  });
  if (!parsed.success) redirect("/me?error=invalid");

  const { error } = await supabase
    .from("people")
    .update({
      nickname: parsed.data.nickname || null,
      email: parsed.data.email || null,
      phone: parsed.data.phone ? normalizePhonePH(parsed.data.phone) : null,
      birthdate: parsed.data.birthdate || null,
      // opt-in member directory (DPA 2012: default hidden)
      directory_visible: formData.get("directory_visible") === "on",
    })
    .eq("id", personId);
  if (error) redirect("/me?error=generic");

  revalidatePath("/me");
  redirect("/me?message=saved");
}

export async function requestGroupJoin(formData: FormData) {
  const { supabase } = await requireChurch();

  const groupId = z.uuid().safeParse(formData.get("group_id"));
  if (!groupId.success) redirect("/me?tab=groups&error=invalid");

  // Security-definer RPC: validates open group, dedupes, notifies leaders.
  const { error } = await supabase.rpc("request_group_join", {
    p_group_id: groupId.data,
  });

  revalidatePath("/me");
  redirect(`/me?tab=groups${error ? "&error=generic" : "&message=requested"}`);
}

const conversationSchema = z.object({
  subject: z.string().trim().min(2).max(200),
  category: z.enum(["prayer", "question", "pastoral", "other"]),
  body: z.string().trim().min(1).max(5000),
});

export async function startConversation(formData: FormData) {
  const { supabase, user, churchId } = await requireChurch();

  const parsed = conversationSchema.safeParse({
    subject: formData.get("subject"),
    category: formData.get("category") ?? "other",
    body: formData.get("body"),
  });
  if (!parsed.success) redirect("/me?tab=messages&error=invalid");

  const { data: membership } = await supabase
    .from("church_memberships")
    .select("person_id")
    .eq("user_id", user.id)
    .eq("church_id", churchId)
    .single();
  if (!membership?.person_id) redirect("/me?tab=messages&error=generic");

  const { data: convo, error } = await supabase
    .from("conversations")
    .insert({
      church_id: churchId,
      person_id: membership.person_id,
      subject: parsed.data.subject,
      category: parsed.data.category,
    })
    .select("id")
    .single();
  if (error || !convo) redirect("/me?tab=messages&error=generic");

  const { error: msgErr } = await supabase.from("conversation_messages").insert({
    church_id: churchId,
    conversation_id: convo.id,
    sender: "member",
    sender_user_id: user.id,
    body: parsed.data.body,
  });
  if (msgErr) redirect("/me?tab=messages&error=generic");

  revalidatePath("/me");
  redirect(`/me/messages/${convo.id}`);
}

export async function replyToConversation(
  conversationId: string,
  formData: FormData,
) {
  const { supabase, user, churchId } = await requireChurch();

  const body = String(formData.get("body") ?? "").trim();
  if (!body || body.length > 5000) {
    redirect(`/me/messages/${conversationId}?error=invalid`);
  }

  // RLS only allows inserting into the member's own conversations;
  // a member reply also reopens a closed thread (DB trigger).
  const { error } = await supabase.from("conversation_messages").insert({
    church_id: churchId,
    conversation_id: conversationId,
    sender: "member",
    sender_user_id: user.id,
    body,
  });
  if (error) redirect(`/me/messages/${conversationId}?error=generic`);

  revalidatePath(`/me/messages/${conversationId}`);
  redirect(`/me/messages/${conversationId}`);
}

export async function saveSermonProgress(
  sermonId: string,
  positionSeconds: number,
  completed: boolean,
) {
  const { supabase, user, churchId } = await requireChurch();
  const { data: membership } = await supabase
    .from("church_memberships")
    .select("person_id")
    .eq("user_id", user.id)
    .eq("church_id", churchId)
    .single();
  if (!membership?.person_id) return;

  // RLS re-checks person_id = my_person_id() on the way in.
  await supabase.from("sermon_progress").upsert(
    {
      church_id: churchId,
      person_id: membership.person_id,
      sermon_id: sermonId,
      position_seconds: Math.max(0, Math.floor(positionSeconds) || 0),
      completed,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "person_id,sermon_id" },
  );
}

export async function rsvpToEvent(eventId: string) {
  const { supabase } = await requireChurch();
  const { data: status, error } = await supabase.rpc("rsvp_to_event", {
    p_event_id: eventId,
  });
  revalidatePath("/me");
  redirect(
    `/me?tab=schedule${error ? "&error=generic" : `&rsvp=${status}`}`,
  );
}

export async function cancelRsvp(eventId: string) {
  const { supabase } = await requireChurch();
  await supabase.rpc("cancel_rsvp", { p_event_id: eventId });
  revalidatePath("/me");
  redirect("/me?tab=schedule&rsvp=cancelled");
}

const prayerSchema = z.object({
  body: z.string().trim().min(3).max(2000),
  visibility: z.enum(["church", "private"]),
});

async function myPersonId(supabase: Awaited<ReturnType<typeof requireChurch>>["supabase"], userId: string, churchId: string) {
  const { data } = await supabase
    .from("church_memberships")
    .select("person_id")
    .eq("user_id", userId)
    .eq("church_id", churchId)
    .single();
  return data?.person_id ?? null;
}

export async function postPrayer(formData: FormData) {
  const { supabase, user, churchId } = await requireChurch();
  const personId = await myPersonId(supabase, user.id, churchId);
  if (!personId) redirect("/me?tab=prayer&error=generic");

  const parsed = prayerSchema.safeParse({
    body: formData.get("body"),
    visibility: formData.get("visibility") ?? "church",
  });
  if (!parsed.success) redirect("/me?tab=prayer&error=invalid");

  const { error } = await supabase.from("prayer_requests").insert({
    church_id: churchId,
    person_id: personId,
    body: parsed.data.body,
    visibility: parsed.data.visibility,
    is_anonymous: formData.get("is_anonymous") === "on",
  });
  if (error) redirect("/me?tab=prayer&error=generic");

  revalidatePath("/me");
  redirect("/me?tab=prayer&message=prayed");
}

export async function togglePray(prayerId: string) {
  const { supabase, user, churchId } = await requireChurch();
  const personId = await myPersonId(supabase, user.id, churchId);
  if (!personId) return;

  const { data: existing } = await supabase
    .from("prayer_reactions")
    .select("id")
    .eq("prayer_id", prayerId)
    .maybeSingle();

  if (existing) {
    await supabase.from("prayer_reactions").delete().eq("id", existing.id);
  } else {
    await supabase.from("prayer_reactions").insert({
      church_id: churchId,
      prayer_id: prayerId,
      person_id: personId,
    });
  }
  revalidatePath("/me");
}

export async function setPrayerAnswered(prayerId: string) {
  const { supabase } = await requireChurch();
  // RLS: only the author (or staff) may update.
  await supabase
    .from("prayer_requests")
    .update({ status: "answered" })
    .eq("id", prayerId);
  revalidatePath("/me");
}

export async function deletePrayer(prayerId: string) {
  const { supabase } = await requireChurch();
  await supabase.from("prayer_requests").delete().eq("id", prayerId);
  revalidatePath("/me");
}

export async function markAllNotificationsRead() {
  const { supabase } = await requireChurch();
  // RLS scopes this to the member's own notifications.
  await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .is("read_at", null);
  revalidatePath("/me");
}

export async function respondToMyAssignment(
  assignmentId: string,
  accept: boolean,
) {
  const { supabase } = await requireChurch();
  await supabase
    .from("volunteer_assignments")
    .update({
      status: accept ? "accepted" : "declined",
      responded_at: new Date().toISOString(),
    })
    .eq("id", assignmentId);
  revalidatePath("/me");
}
