"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { findSchedulingConflicts } from "@faithflow/core";
import { requireRole } from "@/lib/auth";
import { isoToManilaDate } from "@/lib/dates";

export async function createTeam(formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = z
    .object({
      name: z.string().trim().min(1).max(120),
      ministry_area: z.string().trim().max(120).optional().or(z.literal("")),
    })
    .safeParse({
      name: formData.get("name"),
      ministry_area: formData.get("ministry_area"),
    });
  if (!parsed.success) redirect("/volunteers?error=invalid");

  const { error } = await supabase.from("teams").insert({
    church_id: churchId,
    name: parsed.data.name,
    ministry_area: parsed.data.ministry_area || null,
  });
  if (error) redirect("/volunteers?error=generic");
  revalidatePath("/volunteers");
  redirect("/volunteers");
}

export async function addPosition(teamId: string, formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = z
    .object({
      team_id: z.uuid(),
      name: z.string().trim().min(1).max(120),
    })
    .safeParse({ team_id: teamId, name: formData.get("name") });
  if (!parsed.success) redirect("/volunteers?error=invalid");

  const { error } = await supabase.from("team_positions").insert({
    church_id: churchId,
    team_id: parsed.data.team_id,
    name: parsed.data.name,
  });
  if (error) redirect("/volunteers?error=generic");
  revalidatePath("/volunteers");
  redirect("/volunteers");
}

const assignmentSchema = z.object({
  person_id: z.uuid(),
  team_id: z.uuid(),
  position_id: z.uuid().optional().or(z.literal("")),
  event_id: z.uuid().optional().or(z.literal("")),
  serve_on: z.iso.date().optional().or(z.literal("")),
});

export async function createAssignment(formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = assignmentSchema.safeParse({
    person_id: formData.get("person_id"),
    team_id: formData.get("team_id"),
    position_id: formData.get("position_id"),
    event_id: formData.get("event_id"),
    serve_on: formData.get("serve_on"),
  });
  if (!parsed.success) redirect("/volunteers?error=invalid");
  const { person_id, team_id, position_id, event_id } = parsed.data;

  // Resolve the serving date: explicit date, or the event's date.
  let serveOn = parsed.data.serve_on ?? "";
  if (!serveOn && event_id) {
    const { data: event } = await supabase
      .from("events")
      .select("starts_at")
      .eq("id", event_id)
      .single();
    // the calendar date the event falls on in Manila, not in UTC
    serveOn = event?.starts_at ? isoToManilaDate(event.starts_at) : "";
  }
  if (!serveOn) redirect("/volunteers?error=invalid");

  // Conflict detection (spec §4.3): blockouts + same-day double booking.
  const [{ data: existing }, { data: blockouts }] = await Promise.all([
    supabase
      .from("volunteer_assignments")
      .select("serve_on, teams(name), team_positions(name)")
      .eq("person_id", person_id)
      .eq("serve_on", serveOn)
      .neq("status", "declined"),
    supabase
      .from("blockout_dates")
      .select("starts_on, ends_on, reason")
      .eq("person_id", person_id)
      .lte("starts_on", serveOn)
      .gte("ends_on", serveOn),
  ]);

  const conflicts = findSchedulingConflicts(
    serveOn,
    (existing ?? []).map((a) => ({
      date: a.serve_on ?? serveOn,
      label: [a.teams?.name, a.team_positions?.name].filter(Boolean).join(" — "),
    })),
    blockouts ?? [],
  );
  if (conflicts.length > 0) {
    redirect(
      `/volunteers?error=conflict&detail=${encodeURIComponent(conflicts[0].message)}`,
    );
  }

  const { error } = await supabase.from("volunteer_assignments").insert({
    church_id: churchId,
    person_id,
    team_id,
    position_id: position_id || null,
    event_id: event_id || null,
    serve_on: serveOn,
  });
  if (error) redirect("/volunteers?error=generic");
  revalidatePath("/volunteers");
  redirect("/volunteers");
}

export async function removeAssignment(assignmentId: string) {
  const { supabase } = await requireRole("staff");
  await supabase.from("volunteer_assignments").delete().eq("id", assignmentId);
  revalidatePath("/volunteers");
}

const blockoutSchema = z.object({
  person_id: z.uuid(),
  starts_on: z.iso.date(),
  ends_on: z.iso.date().optional().or(z.literal("")),
  reason: z.string().trim().max(200).optional().or(z.literal("")),
});

export async function addBlockout(formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = blockoutSchema.safeParse({
    person_id: formData.get("person_id"),
    starts_on: formData.get("starts_on"),
    ends_on: formData.get("ends_on"),
    reason: formData.get("reason"),
  });
  if (!parsed.success) redirect("/volunteers?error=invalid");

  const { error } = await supabase.from("blockout_dates").insert({
    church_id: churchId,
    person_id: parsed.data.person_id,
    starts_on: parsed.data.starts_on,
    ends_on: parsed.data.ends_on || parsed.data.starts_on,
    reason: parsed.data.reason || null,
  });
  if (error) redirect("/volunteers?error=generic");
  revalidatePath("/volunteers");
  redirect("/volunteers");
}

export async function removeBlockout(blockoutId: string) {
  const { supabase } = await requireRole("staff");
  await supabase.from("blockout_dates").delete().eq("id", blockoutId);
  revalidatePath("/volunteers");
}
