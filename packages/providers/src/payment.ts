export type PaymentMethod =
  | "gcash"
  | "maya"
  | "card"
  | "grabpay"
  | "qrph"
  | "cash"
  | "check"
  | "bank";

export interface CreateCheckoutInput {
  churchId: string;
  amountCents: number; // centavos
  currency: "PHP";
  description: string;
  methods: PaymentMethod[];
  successUrl: string;
  cancelUrl: string;
  metadata?: Record<string, string>;
}

export interface CheckoutSession {
  providerRef: string;
  checkoutUrl: string;
}

export interface WebhookEvent {
  type: "payment.succeeded" | "payment.failed" | "payment.refunded";
  providerRef: string;
  amountCents: number;
  method: PaymentMethod;
  metadata: Record<string, string>;
}

export interface PaymentProvider {
  readonly name: string; // 'paymongo' | 'xendit' | 'manual'
  createCheckout(input: CreateCheckoutInput): Promise<CheckoutSession>;
  /** Verify signature and parse a raw webhook request body. Throws on invalid signature. */
  parseWebhook(rawBody: string, signatureHeader: string): Promise<WebhookEvent>;
}
