export interface SendSmsInput {
  /** Normalized +63 format. */
  to: string;
  body: string;
  senderName?: string;
}

export interface SendSmsResult {
  providerRef: string;
  /** Credits consumed (multi-part messages cost more). */
  creditsUsed: number;
}

export interface SmsProvider {
  readonly name: string; // 'semaphore' | 'movider' | 'noop'
  send(input: SendSmsInput): Promise<SendSmsResult>;
}

/** Placeholder until the SMS sender ID is approved (spec §10 locked decision 2). */
export class NoopSmsProvider implements SmsProvider {
  readonly name = "noop";
  async send(input: SendSmsInput): Promise<SendSmsResult> {
    console.warn(`[sms:noop] would send to ${input.to}: ${input.body}`);
    return { providerRef: `noop-${Date.now()}`, creditsUsed: 0 };
  }
}
