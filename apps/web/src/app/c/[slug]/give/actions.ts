"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimitOk } from "@/lib/rate-limit";

/** DB backstop: max new pending proof-donations per church per hour. */
const MAX_PENDING_PER_HOUR = 120;

const MAX_PROOF_BYTES = 5 * 1024 * 1024;
const PROOF_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const donationSchema = z.object({
  fund_id: z.uuid(),
  amount_pesos: z.coerce.number().min(1).max(10_000_000),
  method: z.enum(["gcash", "maya", "bank"]),
  donor_name: z.string().trim().min(2).max(120),
  donor_contact: z.string().trim().max(120).optional().or(z.literal("")),
});

export async function submitDonation(slug: string, formData: FormData) {
  const base = `/c/${slug}/give`;

  // Unauthenticated + service-role + storage upload: rate-limit hard.
  if (!(await rateLimitOk("give", 5))) redirect(`${base}?error=rate`);

  const parsed = donationSchema.safeParse({
    fund_id: formData.get("fund_id"),
    amount_pesos: formData.get("amount_pesos"),
    method: formData.get("method") ?? "gcash",
    donor_name: formData.get("donor_name"),
    donor_contact: formData.get("donor_contact"),
  });
  if (!parsed.success) redirect(`${base}?error=invalid`);

  const proof = formData.get("proof");
  if (!(proof instanceof File) || proof.size === 0) {
    redirect(`${base}?error=proof`);
  }
  const ext = PROOF_TYPES[proof.type];
  if (!ext || proof.size > MAX_PROOF_BYTES) redirect(`${base}?error=proof`);

  // No user session on the public page — service role, church resolved
  // strictly from the slug and the fund double-checked against it.
  const admin = createAdminClient();
  const { data: church } = await admin
    .from("churches")
    .select("id")
    .eq("slug", slug)
    .single();
  if (!church) redirect(`${base}?error=generic`);

  const { data: fund } = await admin
    .from("funds")
    .select("id")
    .eq("id", parsed.data.fund_id)
    .eq("church_id", church.id)
    .eq("is_active", true)
    .maybeSingle();
  if (!fund) redirect(`${base}?error=invalid`);

  // Per-instance rate limiting isn't a guarantee on serverless — also cap
  // unverified submissions per church per hour before touching storage.
  const hourAgo = new Date(Date.now() - 3600_000).toISOString();
  const { count: recentPending } = await admin
    .from("donations")
    .select("id", { count: "exact", head: true })
    .eq("church_id", church.id)
    .eq("status", "pending")
    .gte("created_at", hourAgo);
  if ((recentPending ?? 0) >= MAX_PENDING_PER_HOUR) {
    redirect(`${base}?error=rate`);
  }

  const proofPath = `${church.id}/${crypto.randomUUID()}.${ext}`;
  const { error: uploadErr } = await admin.storage
    .from("giving-proofs")
    .upload(proofPath, proof, { contentType: proof.type });
  if (uploadErr) redirect(`${base}?error=generic`);

  const { error: insertErr } = await admin.from("donations").insert({
    church_id: church.id,
    fund_id: fund.id,
    amount_cents: Math.round(parsed.data.amount_pesos * 100),
    method: parsed.data.method,
    source: "online",
    provider: "manual",
    proof_path: proofPath,
    status: "pending",
    donor_name: parsed.data.donor_name,
    donor_contact: parsed.data.donor_contact || null,
  });
  if (insertErr) redirect(`${base}?error=generic`);

  redirect(`${base}?submitted=1`);
}
