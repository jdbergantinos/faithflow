"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { manilaLocalToIso } from "@/lib/dates";
import { logAudit } from "@/lib/audit";

const groupSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  type: z.enum(["small_group", "ministry", "class", "team"]),
  meeting_day: z
    .enum([
      "sunday",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
    ])
    .optional()
    .or(z.literal("")),
  meeting_time: z.string().optional().or(z.literal("")),
  location: z.string().trim().max(200).optional().or(z.literal("")),
  leader_person_id: z.string().uuid().optional().or(z.literal("")),
  capacity: z.coerce.number().int().positive().optional().or(z.literal("")),
  is_open: z.string().optional(),
});

function parseGroupForm(formData: FormData) {
  return groupSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    type: formData.get("type") ?? "small_group",
    meeting_day: formData.get("meeting_day"),
    meeting_time: formData.get("meeting_time"),
    location: formData.get("location"),
    leader_person_id: formData.get("leader_person_id"),
    capacity: formData.get("capacity") || "",
    is_open: formData.get("is_open") ?? undefined,
  });
}

// Returns the row without church_id — inserts add it, updates never
// touch it (tenancy comes from the session, not the form).
function toRow(data: z.infer<typeof groupSchema>) {
  return {
    name: data.name,
    description: data.description || null,
    type: data.type,
    meeting_day: data.meeting_day || null,
    meeting_time: data.meeting_time || null,
    location: data.location || null,
    leader_person_id: data.leader_person_id || null,
    capacity: typeof data.capacity === "number" ? data.capacity : null,
    is_open: data.is_open === "on",
  };
}

export async function createGroup(formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = parseGroupForm(formData);
  if (!parsed.success) redirect("/groups/new?error=invalid");

  const row = toRow(parsed.data);
  const { data: group, error } = await supabase
    .from("groups")
    .insert({ church_id: churchId, ...row })
    .select("id")
    .single();
  if (error || !group) redirect("/groups/new?error=generic");

  // The leader is also a member of their own group.
  if (row.leader_person_id) {
    await supabase.from("group_members").upsert(
      {
        church_id: churchId,
        group_id: group.id,
        person_id: row.leader_person_id,
        role: "leader",
      },
      { onConflict: "group_id,person_id" },
    );
  }

  revalidatePath("/groups");
  redirect(`/groups/${group.id}`);
}

export async function updateGroup(groupId: string, formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = parseGroupForm(formData);
  if (!parsed.success) redirect(`/groups/${groupId}?error=invalid`);

  const updates = toRow(parsed.data);
  const { error } = await supabase
    .from("groups")
    .update(updates)
    .eq("id", groupId);
  if (error) redirect(`/groups/${groupId}?error=generic`);

  if (updates.leader_person_id) {
    await supabase.from("group_members").upsert(
      {
        church_id: churchId,
        group_id: groupId,
        person_id: updates.leader_person_id,
        role: "leader",
      },
      { onConflict: "group_id,person_id" },
    );
  }

  revalidatePath(`/groups/${groupId}`);
  revalidatePath("/groups");
  redirect(`/groups/${groupId}?message=saved`);
}

export async function setGroupArchived(groupId: string, archived: boolean) {
  const { supabase, churchId, user } = await requireRole("staff");
  await supabase
    .from("groups")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", groupId);
  await logAudit(supabase, {
    churchId,
    userId: user.id,
    action: archived ? "group.archive" : "group.unarchive",
    entity: "group",
    entityId: groupId,
  });
  revalidatePath("/groups");
  revalidatePath(`/groups/${groupId}`);
}

export async function addGroupMember(groupId: string, formData: FormData) {
  const { supabase, churchId } = await requireRole("group_leader");

  const personId = String(formData.get("person_id") ?? "");
  const role = String(formData.get("role") ?? "member");
  if (!personId) redirect(`/groups/${groupId}`);

  await supabase.from("group_members").upsert(
    {
      church_id: churchId,
      group_id: groupId,
      person_id: personId,
      role: (["leader", "apprentice", "member"].includes(role)
        ? role
        : "member") as "leader" | "apprentice" | "member",
    },
    { onConflict: "group_id,person_id" },
  );
  revalidatePath(`/groups/${groupId}`);
  redirect(`/groups/${groupId}`);
}

export async function respondJoinRequest(
  groupId: string,
  requestId: string,
  approve: boolean,
) {
  // The RPC re-checks authorization (group leader or staff) in SQL.
  const { supabase } = await requireRole("group_leader");
  await supabase.rpc("respond_group_join", {
    p_request_id: requestId,
    p_approve: approve,
  });
  revalidatePath(`/groups/${groupId}`);
  revalidatePath("/me");
}

export async function removeGroupMember(groupId: string, memberId: string) {
  const { supabase } = await requireRole("group_leader");
  await supabase.from("group_members").delete().eq("id", memberId);
  revalidatePath(`/groups/${groupId}`);
}

export async function createMeeting(groupId: string, formData: FormData) {
  const { supabase, churchId } = await requireRole("group_leader");

  // Manila wall-clock → UTC instant; null (unparseable) would have made
  // toISOString() throw before.
  const heldAt = manilaLocalToIso(String(formData.get("held_at") ?? ""));
  if (!heldAt) redirect(`/groups/${groupId}?error=invalid`);

  const { data: meeting, error } = await supabase
    .from("group_meetings")
    .insert({
      church_id: churchId,
      group_id: groupId,
      held_at: heldAt,
      notes: String(formData.get("notes") ?? "").trim() || null,
      prayer_requests:
        String(formData.get("prayer_requests") ?? "").trim() || null,
    })
    .select("id")
    .single();
  if (error || !meeting) redirect(`/groups/${groupId}?error=generic`);

  revalidatePath(`/groups/${groupId}`);
  redirect(`/groups/${groupId}/meetings/${meeting.id}`);
}

export async function updateMeeting(
  groupId: string,
  meetingId: string,
  formData: FormData,
) {
  const { supabase } = await requireRole("group_leader");

  await supabase
    .from("group_meetings")
    .update({
      notes: String(formData.get("notes") ?? "").trim() || null,
      prayer_requests:
        String(formData.get("prayer_requests") ?? "").trim() || null,
    })
    .eq("id", meetingId);

  revalidatePath(`/groups/${groupId}/meetings/${meetingId}`);
  redirect(`/groups/${groupId}/meetings/${meetingId}?message=saved`);
}

export async function saveAttendance(
  groupId: string,
  meetingId: string,
  formData: FormData,
) {
  const { supabase, churchId } = await requireRole("group_leader");

  const present = formData.getAll("present").map(String).filter(Boolean);

  // Replace-all: clear this meeting's attendance, insert the ticked set.
  await supabase
    .from("attendance")
    .delete()
    .eq("context_type", "group_meeting")
    .eq("context_id", meetingId);

  if (present.length > 0) {
    await supabase.from("attendance").insert(
      present.map((personId) => ({
        church_id: churchId,
        person_id: personId,
        context_type: "group_meeting" as const,
        context_id: meetingId,
      })),
    );
  }

  revalidatePath(`/groups/${groupId}/meetings/${meetingId}`);
  redirect(`/groups/${groupId}/meetings/${meetingId}?message=saved`);
}
