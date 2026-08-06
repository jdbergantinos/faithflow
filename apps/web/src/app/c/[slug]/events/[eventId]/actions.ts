"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { rateLimitOk } from "@/lib/rate-limit";

const registrationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  email: z.email().optional().or(z.literal("")),
  quantity: z.coerce.number().int().min(1).max(20),
});

export async function registerForEvent(
  slug: string,
  eventId: string,
  formData: FormData,
) {
  const base = `/c/${slug}/events/${eventId}`;

  if (!(await rateLimitOk("register-event", 10))) {
    redirect(`${base}?error=rate`);
  }

  const parsed = registrationSchema.safeParse({
    name: formData.get("name"),
    phone: formData.get("phone"),
    email: formData.get("email"),
    quantity: formData.get("quantity") ?? 1,
  });
  if (!parsed.success) redirect(`${base}?error=invalid`);

  const supabase = await createClient();
  const { data: status, error } = await supabase.rpc("register_for_event", {
    p_event_id: eventId,
    p_name: parsed.data.name,
    p_phone: parsed.data.phone || undefined,
    p_email: parsed.data.email || undefined,
    p_quantity: parsed.data.quantity,
  });

  if (error) {
    const reason = error.message.includes("closed") ? "closed" : "generic";
    redirect(`${base}?error=${reason}`);
  }

  redirect(`${base}?registered=${status}`);
}
