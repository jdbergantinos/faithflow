import { headers } from "next/headers";

// Best-effort per-IP sliding-window rate limiter for public endpoints
// (spec "Non-Functional Guardrails": rate-limit public endpoints).
//
// In-memory, so each serverless instance counts separately: this blunts
// naive spam loops hitting a warm instance but is not a hard guarantee.
// Costly writes (e.g. public proof uploads) must pair this with a
// DB-side backstop; a shared store (Upstash/Vercel KV) can replace this
// without changing call sites.
const hits = new Map<string, number[]>();

/**
 * Returns true when the caller is within `limit` calls per `windowMs`
 * for this action, false when they should be turned away.
 */
export async function rateLimitOk(
  action: string,
  limit: number,
  windowMs = 60_000,
): Promise<boolean> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  const key = `${action}:${ip}`;
  const now = Date.now();

  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);

  // Opportunistic cleanup so the map can't grow without bound.
  if (hits.size > 5_000) {
    for (const [k, v] of hits) {
      if (v.every((t) => now - t >= windowMs)) hits.delete(k);
    }
  }
  return true;
}
