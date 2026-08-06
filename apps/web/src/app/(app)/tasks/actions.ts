"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireChurch, requireRole } from "@/lib/auth";
import { manilaDatePlusDays } from "@/lib/dates";

const taskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  details: z.string().trim().max(5000).optional().or(z.literal("")),
  person_id: z.uuid().optional().or(z.literal("")),
  assigned_to: z.uuid().optional().or(z.literal("")),
  due_date: z.iso.date().optional().or(z.literal("")),
});

export async function createTask(formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = taskSchema.safeParse({
    title: formData.get("title"),
    details: formData.get("details"),
    person_id: formData.get("person_id"),
    assigned_to: formData.get("assigned_to"),
    due_date: formData.get("due_date"),
  });
  if (!parsed.success) redirect("/tasks?error=invalid");

  const { error } = await supabase.from("follow_up_tasks").insert({
    church_id: churchId,
    title: parsed.data.title,
    details: parsed.data.details || null,
    person_id: parsed.data.person_id || null,
    assigned_to: parsed.data.assigned_to || null,
    due_date: parsed.data.due_date || null,
  });
  if (error) redirect("/tasks?error=generic");

  revalidatePath("/tasks");
  redirect("/tasks");
}

const TASK_STATUSES = ["open", "done", "snoozed"] as const;

export async function setTaskStatus(
  taskId: string,
  status: "open" | "done" | "snoozed",
) {
  // Server actions are network endpoints — the TS type on `status` does
  // not exist at runtime, so re-check before writing.
  if (!(TASK_STATUSES as readonly string[]).includes(status)) return;

  // Assignees (any role) may update their own tasks; RLS enforces scope.
  const { supabase } = await requireChurch();

  const updates: {
    status: "open" | "done" | "snoozed";
    completed_at: string | null;
    snoozed_until: string | null;
  } = {
    status,
    completed_at: status === "done" ? new Date().toISOString() : null,
    snoozed_until: status === "snoozed" ? manilaDatePlusDays(3) : null,
  };

  await supabase.from("follow_up_tasks").update(updates).eq("id", taskId);
  revalidatePath("/tasks");
}
