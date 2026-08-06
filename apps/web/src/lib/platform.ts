/**
 * Platform-owner gate for the /platform analytics page. Owners are listed
 * in PLATFORM_OWNER_EMAILS (comma-separated). Server-only — reads a
 * non-public env var.
 */
export function isPlatformOwner(email: string | null | undefined): boolean {
  if (!email) return false;
  const owners = (process.env.PLATFORM_OWNER_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return owners.includes(email.toLowerCase());
}
