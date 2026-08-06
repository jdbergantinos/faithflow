import { headers } from "next/headers";

/** Origin of the current request (proxy-aware) for building absolute URLs. */
export async function siteOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

/**
 * Clamp a user-supplied post-login destination to an internal path.
 * Anything that isn't a plain same-site path falls back to /dashboard:
 * "//host" is protocol-relative, and backslashes are normalized to
 * slashes by browsers (so "/\host" would also escape the site).
 */
export function safeInternalPath(value: string | null | undefined): string {
  if (
    value &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\")
  ) {
    return value;
  }
  return "/dashboard";
}
