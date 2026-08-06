import { textToEmailHtml } from "@faithflow/core";
import type { createClient } from "@/lib/supabase/server";
import { getEmailProvider } from "@/lib/email";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

export interface MailRecipient {
  personId: string;
  email: string;
}

/**
 * Best-effort email fan-out to members, mirrored into message_log.
 * - No-ops silently when no email provider is configured (NoopEmailProvider).
 * - Never throws: an email failure must never break the action that
 *   triggered it (posting an announcement, replying in the inbox).
 * - Sends sequentially like sendBroadcast; fine for current church sizes,
 *   a background queue is the scaling path if member counts grow large.
 */
export async function sendMemberEmails(
  supabase: ServerClient,
  churchId: string,
  recipients: MailRecipient[],
  subject: string,
  body: string,
): Promise<{ sent: number; failed: number }> {
  const provider = getEmailProvider();
  if (provider.name === "noop" || recipients.length === 0) {
    return { sent: 0, failed: 0 };
  }

  const html = textToEmailHtml(body);
  const logs = [];
  let sent = 0;
  let failed = 0;

  for (const r of recipients) {
    try {
      const res = await provider.send({ to: r.email, subject, html, text: body });
      sent++;
      logs.push({
        church_id: churchId,
        person_id: r.personId,
        channel: "email" as const,
        to_address: r.email,
        body: subject,
        status: "sent",
        provider_ref: res.providerRef,
      });
    } catch {
      failed++;
      logs.push({
        church_id: churchId,
        person_id: r.personId,
        channel: "email" as const,
        to_address: r.email,
        body: subject,
        status: "failed",
      });
    }
  }

  if (logs.length > 0) await supabase.from("message_log").insert(logs);
  return { sent, failed };
}
