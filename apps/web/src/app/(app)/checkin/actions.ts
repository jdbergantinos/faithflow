"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";

const sessionSchema = z.object({
  name: z.string().trim().min(1).max(120),
  event_id: z.uuid().optional().or(z.literal("")),
});

export async function createSession(formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = sessionSchema.safeParse({
    name: formData.get("name"),
    event_id: formData.get("event_id"),
  });
  if (!parsed.success) redirect("/checkin?error=invalid");

  const { data: session, error } = await supabase
    .from("checkin_sessions")
    .insert({
      church_id: churchId,
      name: parsed.data.name,
      security_codes: formData.get("security_codes") === "on",
      event_id: parsed.data.event_id || null,
    })
    .select("id")
    .single();
  if (error || !session) redirect("/checkin?error=generic");

  revalidatePath("/checkin");
  redirect(`/checkin/${session.id}/kiosk`);
}

export async function endSession(sessionId: string) {
  const { supabase } = await requireRole("staff");
  await supabase
    .from("checkin_sessions")
    .update({ ends_at: new Date().toISOString() })
    .eq("id", sessionId);
  revalidatePath("/checkin");
}
