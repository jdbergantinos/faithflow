export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
}

export interface SendEmailResult {
  providerRef: string;
}

export interface EmailProvider {
  readonly name: string; // 'resend' | 'noop'
  send(input: SendEmailInput): Promise<SendEmailResult>;
}

/** Logs instead of sending — used until a RESEND_API_KEY is configured. */
export class NoopEmailProvider implements EmailProvider {
  readonly name = "noop";
  async send(input: SendEmailInput): Promise<SendEmailResult> {
    console.warn(`[email:noop] would send to ${input.to}: ${input.subject}`);
    return { providerRef: `noop-${Date.now()}` };
  }
}

/**
 * Resend implementation via the REST API (no SDK — spec §8: app code only
 * ever sees the EmailProvider interface).
 */
export class ResendEmailProvider implements EmailProvider {
  readonly name = "resend";

  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}

  async send(input: SendEmailInput): Promise<SendEmailResult> {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: this.from,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
        reply_to: input.replyTo,
      }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`resend ${res.status}: ${detail.slice(0, 200)}`);
    }
    const data = (await res.json()) as { id: string };
    return { providerRef: data.id };
  }
}
