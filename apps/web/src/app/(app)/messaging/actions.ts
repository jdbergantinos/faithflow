"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { textToEmailHtml } from "@faithflow/core";
import { requireRole } from "@/lib/auth";
import { getEmailProvider } from "@/lib/email";
import { sendMemberEmails } from "@/lib/notify";
import { logAudit } from "@/lib/audit";
import { t } from "@/lib/i18n";

const MAX_RECIPIENTS = 500;

const broadcastSchema = z.object({
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(20_000),
  status: z.string().optional().or(z.literal("")),
  tag_id: z.string().optional().or(z.literal("")),
});

export async function sendBroadcast(formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = broadcastSchema.safeParse({
    subject: formData.get("subject"),
    body: formData.get("body"),
    status: formData.get("status"),
    tag_id: formData.get("tag_id"),
  });
  if (!parsed.success) redirect("/messaging?error=invalid");
  const { subject, body, status, tag_id } = parsed.data;

  // Resolve the audience: active people with an email, optionally
  // filtered by member status and/or tag.
  let query = supabase
    .from("people")
    .select("id, email, first_name, person_tags(tag_id)")
    .is("archived_at", null)
    .not("email", "is", null)
    .limit(MAX_RECIPIENTS);
  if (status) query = query.eq("member_status", status);
  const { data: candidates } = await query;

  const recipients = (candidates ?? []).filter(
    (p) =>
      p.email &&
      (!tag_id || (p.person_tags ?? []).some((pt) => pt.tag_id === tag_id)),
  );

  const { data: broadcast } = await supabase
    .from("broadcasts")
    .insert({
      church_id: churchId,
      channel: "email",
      subject,
      body,
      audience: { statuses: status ? [status] : [], tag_ids: tag_id ? [tag_id] : [] },
    })
    .select("id")
    .single();
  if (!broadcast) redirect("/messaging?error=generic");

  const provider = getEmailProvider();
  const html = textToEmailHtml(body);

  let sent = 0;
  let failed = 0;
  let skipped = 0;
  const logs = [];
  for (const person of recipients) {
    if (provider.name === "noop") {
      skipped++;
      logs.push({
        church_id: churchId,
        broadcast_id: broadcast.id,
        person_id: person.id,
        channel: "email" as const,
        to_address: person.email!,
        body: subject,
        status: "skipped_no_provider",
      });
      continue;
    }
    try {
      const result = await provider.send({
        to: person.email!,
        subject,
        html,
        text: body,
      });
      sent++;
      logs.push({
        church_id: churchId,
        broadcast_id: broadcast.id,
        person_id: person.id,
        channel: "email" as const,
        to_address: person.email!,
        body: subject,
        status: "sent",
        provider_ref: result.providerRef,
      });
    } catch {
      failed++;
      logs.push({
        church_id: churchId,
        broadcast_id: broadcast.id,
        person_id: person.id,
        channel: "email" as const,
        to_address: person.email!,
        body: subject,
        status: "failed",
      });
    }
  }

  if (logs.length > 0) await supabase.from("message_log").insert(logs);
  await supabase
    .from("broadcasts")
    .update({
      sent_at: new Date().toISOString(),
      stats: { sent, failed, skipped },
    })
    .eq("id", broadcast.id);

  revalidatePath("/messaging");
  redirect(`/messaging?sent=${sent}&failed=${failed}&skipped=${skipped}`);
}

const announcementSchema = z.object({
  title: z.string().trim().min(2).max(200),
  body: z.string().trim().min(1).max(10_000),
});

export async function createAnnouncement(formData: FormData) {
  const { supabase, churchId, user } = await requireRole("staff");

  const parsed = announcementSchema.safeParse({
    title: formData.get("title"),
    body: formData.get("body"),
  });
  if (!parsed.success) redirect("/messaging?error=invalid");

  const { data: announcement, error } = await supabase
    .from("announcements")
    .insert({
      church_id: churchId,
      title: parsed.data.title,
      body: parsed.data.body,
      created_by: user.id,
    })
    .select("id")
    .single();
  if (error || !announcement) redirect("/messaging?error=generic");

  // Login-linked members (portal users) — email + their contact info.
  const { data: linked } = await supabase
    .from("church_memberships")
    .select("person_id, people(email)")
    .not("person_id", "is", null)
    .limit(500);

  // In-app notification (the bell) for every linked member.
  const targets = (linked ?? [])
    .map((m) => m.person_id)
    .filter((id): id is string => Boolean(id));
  if (targets.length > 0) {
    await supabase.from("notifications").insert(
      targets.map((personId) => ({
        church_id: churchId,
        person_id: personId,
        type: "announcement" as const,
        title: parsed.data.title,
        body: parsed.data.body.slice(0, 200),
        href: "/me?tab=announcements",
      })),
    );
  }

  // Email those who have an address (best-effort; won't block the post).
  const mailTo = (linked ?? [])
    .filter((m) => m.person_id && m.people?.email)
    .map((m) => ({ personId: m.person_id as string, email: m.people!.email! }));
  await sendMemberEmails(
    supabase,
    churchId,
    mailTo,
    `📣 ${parsed.data.title}`,
    parsed.data.body,
  );

  revalidatePath("/messaging");
  revalidatePath("/me");
  redirect("/messaging?posted=1");
}

export async function deleteAnnouncement(announcementId: string) {
  const { supabase, churchId, user } = await requireRole("staff");
  await supabase.from("announcements").delete().eq("id", announcementId);
  await logAudit(supabase, {
    churchId,
    userId: user.id,
    action: "announcement.delete",
    entity: "announcement",
    entityId: announcementId,
  });
  revalidatePath("/messaging");
  revalidatePath("/me");
}

export async function staffReply(conversationId: string, formData: FormData) {
  const { supabase, churchId, user } = await requireRole("staff");

  const body = String(formData.get("body") ?? "").trim();
  if (!body || body.length > 5000) {
    redirect(`/messaging/inbox/${conversationId}?error=invalid`);
  }

  const { data: convo } = await supabase
    .from("conversations")
    .select("id, person_id, subject")
    .eq("id", conversationId)
    .maybeSingle();
  if (!convo) redirect("/messaging?error=generic");

  const { error } = await supabase.from("conversation_messages").insert({
    church_id: churchId,
    conversation_id: conversationId,
    sender: "staff",
    sender_user_id: user.id,
    body,
  });
  if (error) redirect(`/messaging/inbox/${conversationId}?error=generic`);

  // ping the member's bell
  await supabase.from("notifications").insert({
    church_id: churchId,
    person_id: convo.person_id,
    type: "message",
    title: t.messaging.replyNotification(convo.subject),
    body: body.slice(0, 200),
    href: `/me/messages/${conversationId}`,
  });

  // email the member their reply (best-effort)
  const { data: member } = await supabase
    .from("people")
    .select("email")
    .eq("id", convo.person_id)
    .maybeSingle();
  if (member?.email) {
    await sendMemberEmails(
      supabase,
      churchId,
      [{ personId: convo.person_id, email: member.email }],
      t.messaging.replyNotification(convo.subject),
      `${body}\n\n${t.messaging.emailReplyFooter}`,
    );
  }

  revalidatePath(`/messaging/inbox/${conversationId}`);
  redirect(`/messaging/inbox/${conversationId}`);
}

const CONVERSATION_STATUSES = ["open", "closed"] as const;

export async function setConversationStatus(
  conversationId: string,
  status: "open" | "closed",
) {
  if (!(CONVERSATION_STATUSES as readonly string[]).includes(status)) return;
  const { supabase } = await requireRole("staff");
  await supabase
    .from("conversations")
    .update({ status })
    .eq("id", conversationId);
  revalidatePath("/messaging");
  revalidatePath(`/messaging/inbox/${conversationId}`);
}

const templateSchema = z.object({
  template_name: z.string().trim().min(1).max(120),
  subject: z.string().trim().max(200).optional().or(z.literal("")),
  body: z.string().trim().min(1).max(20_000),
});

export async function saveTemplate(formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = templateSchema.safeParse({
    template_name: formData.get("template_name"),
    subject: formData.get("subject"),
    body: formData.get("body"),
  });
  if (!parsed.success) redirect("/messaging?error=invalid");
  const { template_name: name, subject, body } = parsed.data;

  await supabase.from("message_templates").upsert(
    { church_id: churchId, name, channel: "email", subject, body },
    { onConflict: "church_id,name" },
  );
  revalidatePath("/messaging");
  redirect("/messaging");
}
