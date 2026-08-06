"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { todayManila } from "@/lib/dates";

export async function setPersonStage(personId: string, formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = z
    .object({
      pathway_id: z.uuid(),
      stage_id: z.uuid().optional().or(z.literal("")),
    })
    .safeParse({
      pathway_id: formData.get("pathway_id"),
      stage_id: formData.get("stage_id"),
    });
  if (!parsed.success) redirect(`/people/${personId}?error=invalid`);

  const { error } = await supabase.from("person_pathway_progress").upsert(
    {
      church_id: churchId,
      person_id: personId,
      pathway_id: parsed.data.pathway_id,
      current_stage_id: parsed.data.stage_id || null,
      entered_stage_at: new Date().toISOString(),
    },
    { onConflict: "person_id,pathway_id" },
  );
  if (error) redirect(`/people/${personId}?error=generic`);

  revalidatePath(`/people/${personId}`);
  revalidatePath("/discipleship");
  redirect(`/people/${personId}`);
}

export async function addMilestone(personId: string, formData: FormData) {
  const { supabase, churchId, user } = await requireRole("staff");

  const parsed = z
    .object({
      milestone_def_id: z.uuid(),
      achieved_on: z.iso.date().optional().or(z.literal("")),
    })
    .safeParse({
      milestone_def_id: formData.get("milestone_def_id"),
      achieved_on: formData.get("achieved_on"),
    });
  if (!parsed.success) redirect(`/people/${personId}?error=invalid`);

  const { error } = await supabase.from("person_milestones").upsert(
    {
      church_id: churchId,
      person_id: personId,
      milestone_def_id: parsed.data.milestone_def_id,
      achieved_on: parsed.data.achieved_on || todayManila(),
      recorded_by: user.id,
    },
    { onConflict: "person_id,milestone_def_id" },
  );
  if (error) redirect(`/people/${personId}?error=generic`);

  revalidatePath(`/people/${personId}`);
  redirect(`/people/${personId}`);
}

export async function removeMilestone(personId: string, milestoneId: string) {
  const { supabase } = await requireRole("staff");
  await supabase.from("person_milestones").delete().eq("id", milestoneId);
  revalidatePath(`/people/${personId}`);
}

export async function setDiscipler(personId: string, formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = z.uuid().safeParse(formData.get("discipler_id"));
  if (!parsed.success || parsed.data === personId) {
    redirect(`/people/${personId}?error=invalid`);
  }
  const disciplerId = parsed.data;

  // End any current active mentoring relationship, then start the new one.
  await supabase
    .from("discipleship_relationships")
    .update({ ended_at: todayManila() })
    .eq("disciple_id", personId)
    .eq("type", "mentoring")
    .is("ended_at", null);

  const { error } = await supabase.from("discipleship_relationships").upsert(
    {
      church_id: churchId,
      discipler_id: disciplerId,
      disciple_id: personId,
      type: "mentoring",
      started_at: todayManila(),
      ended_at: null,
    },
    { onConflict: "discipler_id,disciple_id,type" },
  );
  if (error) redirect(`/people/${personId}?error=generic`);

  revalidatePath(`/people/${personId}`);
  revalidatePath("/discipleship");
  redirect(`/people/${personId}`);
}

export async function endRelationship(personId: string, relationshipId: string) {
  const { supabase } = await requireRole("staff");
  await supabase
    .from("discipleship_relationships")
    .update({ ended_at: todayManila() })
    .eq("id", relationshipId);
  revalidatePath(`/people/${personId}`);
  revalidatePath("/discipleship");
}
