import {
  NoopEmailProvider,
  ResendEmailProvider,
  type EmailProvider,
} from "@faithflow/providers";

/**
 * Email goes live the moment RESEND_API_KEY (+ optional EMAIL_FROM) is set —
 * no code changes (locked decision 2: email first, SMS later).
 */
export function getEmailProvider(): EmailProvider {
  const key = process.env.RESEND_API_KEY;
  if (!key) return new NoopEmailProvider();
  return new ResendEmailProvider(
    key,
    process.env.EMAIL_FROM ?? "FaithFlow <onboarding@resend.dev>",
  );
}
