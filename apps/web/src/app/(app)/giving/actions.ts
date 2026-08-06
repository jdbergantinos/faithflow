"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { todayManila } from "@/lib/dates";
import { logAudit } from "@/lib/audit";

export async function confirmDonation(donationId: string, formData: FormData) {
  const { supabase, churchId, user } = await requireRole("staff");

  const personId = String(formData.get("person_id") ?? "");
  const { error } = await supabase
    .from("donations")
    .update({
      status: "succeeded",
      person_id: personId || null,
    })
    .eq("id", donationId)
    .eq("status", "pending");

  if (!error) {
    await logAudit(supabase, {
      churchId,
      userId: user.id,
      action: "donation.confirm",
      entity: "donation",
      entityId: donationId,
      details: { person_id: personId || null },
    });
  }
  revalidatePath("/giving");
  redirect("/giving");
}

export async function rejectDonation(donationId: string) {
  const { supabase, churchId, user } = await requireRole("staff");
  const { error } = await supabase
    .from("donations")
    .update({ status: "failed" })
    .eq("id", donationId)
    .eq("status", "pending");
  if (!error) {
    await logAudit(supabase, {
      churchId,
      userId: user.id,
      action: "donation.reject",
      entity: "donation",
      entityId: donationId,
    });
  }
  revalidatePath("/giving");
}

export async function createBatch(formData: FormData) {
  const { supabase, churchId, user } = await requireRole("staff");

  const parsed = z
    .object({
      name: z.string().trim().min(1).max(120),
      batch_date: z.iso.date().optional().or(z.literal("")),
    })
    .safeParse({
      name: formData.get("name"),
      batch_date: formData.get("batch_date"),
    });
  if (!parsed.success) redirect("/giving/batches?error=invalid");

  const { data: batch } = await supabase
    .from("donation_batches")
    .insert({
      church_id: churchId,
      name: parsed.data.name,
      batch_date: parsed.data.batch_date || todayManila(),
      entered_by: user.id,
    })
    .select("id")
    .single();

  revalidatePath("/giving/batches");
  redirect(batch ? `/giving/batches/${batch.id}` : "/giving/batches");
}

const batchDonationSchema = z.object({
  amount_pesos: z.coerce.number().min(0.01).max(10_000_000),
  method: z.enum(["cash", "check", "gcash", "bank"]),
  person_id: z.uuid().optional().or(z.literal("")),
  fund_id: z.uuid(),
});

export async function addBatchDonation(batchId: string, formData: FormData) {
  const { supabase, churchId, user } = await requireRole("staff");

  const parsed = batchDonationSchema.safeParse({
    amount_pesos: formData.get("amount_pesos"),
    method: formData.get("method") ?? "cash",
    person_id: formData.get("person_id"),
    fund_id: formData.get("fund_id"),
  });
  if (!parsed.success) redirect(`/giving/batches/${batchId}?error=invalid`);

  const fundId = parsed.data.fund_id;
  const amountCents = Math.round(parsed.data.amount_pesos * 100);

  const { data: donation, error } = await supabase
    .from("donations")
    .insert({
      church_id: churchId,
      fund_id: fundId,
      person_id: parsed.data.person_id || null,
      amount_cents: amountCents,
      method: parsed.data.method,
      source: "batch",
      status: "succeeded",
      batch_id: batchId,
    })
    .select("id")
    .single();
  if (error || !donation) redirect(`/giving/batches/${batchId}?error=generic`);

  // keep the running total on the batch
  const { data: sum } = await supabase
    .from("donations")
    .select("amount_cents")
    .eq("batch_id", batchId);
  const total = (sum ?? []).reduce((acc, d) => acc + d.amount_cents, 0);
  await supabase
    .from("donation_batches")
    .update({ total_cents: total })
    .eq("id", batchId);

  await logAudit(supabase, {
    churchId,
    userId: user.id,
    action: "donation.batch_entry",
    entity: "donation",
    entityId: donation.id,
    details: { batch_id: batchId, amount_cents: amountCents },
  });

  revalidatePath(`/giving/batches/${batchId}`);
  redirect(`/giving/batches/${batchId}`);
}

// ---------- pledge campaigns ----------

const campaignSchema = z.object({
  name: z.string().trim().min(2).max(120),
  goal_pesos: z.coerce.number().min(1).max(1_000_000_000),
  starts_on: z.iso.date(),
  ends_on: z.iso.date(),
  fund_id: z.uuid().optional().or(z.literal("")),
});

export async function createCampaign(formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = campaignSchema.safeParse({
    name: formData.get("name"),
    goal_pesos: formData.get("goal_pesos"),
    starts_on: formData.get("starts_on"),
    ends_on: formData.get("ends_on"),
    fund_id: formData.get("fund_id"),
  });
  if (!parsed.success) redirect("/giving/campaigns?error=invalid");

  const { data: campaign } = await supabase
    .from("pledge_campaigns")
    .insert({
      church_id: churchId,
      name: parsed.data.name,
      goal_cents: Math.round(parsed.data.goal_pesos * 100),
      starts_on: parsed.data.starts_on,
      ends_on: parsed.data.ends_on,
      fund_id: parsed.data.fund_id || null,
    })
    .select("id")
    .single();

  revalidatePath("/giving/campaigns");
  redirect(campaign ? `/giving/campaigns/${campaign.id}` : "/giving/campaigns");
}

export async function deleteCampaign(campaignId: string) {
  const { supabase, churchId, user } = await requireRole("staff");
  await supabase.from("pledge_campaigns").delete().eq("id", campaignId);
  await logAudit(supabase, {
    churchId,
    userId: user.id,
    action: "campaign.delete",
    entity: "pledge_campaign",
    entityId: campaignId,
  });
  revalidatePath("/giving/campaigns");
  redirect("/giving/campaigns");
}

const pledgeSchema = z.object({
  person_id: z.uuid(),
  amount_pesos: z.coerce.number().min(1).max(1_000_000_000),
});

export async function addPledge(campaignId: string, formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = pledgeSchema.safeParse({
    person_id: formData.get("person_id"),
    amount_pesos: formData.get("amount_pesos"),
  });
  if (!parsed.success) redirect(`/giving/campaigns/${campaignId}?error=invalid`);

  // one pledge per person per campaign — update the amount if it exists
  await supabase.from("pledges").upsert(
    {
      church_id: churchId,
      campaign_id: campaignId,
      person_id: parsed.data.person_id,
      amount_cents: Math.round(parsed.data.amount_pesos * 100),
    },
    { onConflict: "campaign_id,person_id" },
  );

  revalidatePath(`/giving/campaigns/${campaignId}`);
  redirect(`/giving/campaigns/${campaignId}`);
}

export async function removePledge(campaignId: string, pledgeId: string) {
  const { supabase } = await requireRole("staff");
  await supabase.from("pledges").delete().eq("id", pledgeId);
  revalidatePath(`/giving/campaigns/${campaignId}`);
}

// ---------- recurring gifts (tracked; auto-charge arrives with PayMongo) ----------

const recurringSchema = z.object({
  person_id: z.uuid(),
  fund_id: z.uuid(),
  amount_pesos: z.coerce.number().min(1).max(10_000_000),
  interval: z.enum(["weekly", "monthly"]),
});

export async function createRecurring(formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = recurringSchema.safeParse({
    person_id: formData.get("person_id"),
    fund_id: formData.get("fund_id"),
    amount_pesos: formData.get("amount_pesos"),
    interval: formData.get("interval") ?? "monthly",
  });
  if (!parsed.success) redirect("/giving/campaigns?error=invalid");

  await supabase.from("recurring_gifts").insert({
    church_id: churchId,
    person_id: parsed.data.person_id,
    fund_id: parsed.data.fund_id,
    amount_cents: Math.round(parsed.data.amount_pesos * 100),
    interval: parsed.data.interval,
  });

  revalidatePath("/giving/campaigns");
  redirect("/giving/campaigns?tab=recurring");
}

const RECURRING_STATUSES = ["active", "paused", "cancelled"] as const;

export async function setRecurringStatus(
  recurringId: string,
  status: "active" | "paused" | "cancelled",
) {
  if (!(RECURRING_STATUSES as readonly string[]).includes(status)) return;
  const { supabase } = await requireRole("staff");
  await supabase
    .from("recurring_gifts")
    .update({ status })
    .eq("id", recurringId);
  revalidatePath("/giving/campaigns");
}
