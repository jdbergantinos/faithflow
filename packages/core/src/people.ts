export const MEMBER_STATUSES = [
  "visitor",
  "regular",
  "member",
  "inactive",
] as const;

export type MemberStatus = (typeof MEMBER_STATUSES)[number];

export const HOUSEHOLD_ROLES = ["head", "spouse", "child", "other"] as const;

export type HouseholdRole = (typeof HOUSEHOLD_ROLES)[number];

export const NOTE_CATEGORIES = [
  "pastoral",
  "prayer",
  "follow_up",
  "general",
] as const;

export type NoteCategory = (typeof NOTE_CATEGORIES)[number];

export const NOTE_VISIBILITIES = ["staff", "leaders", "private"] as const;

export type NoteVisibility = (typeof NOTE_VISIBILITIES)[number];

/**
 * Normalizes a Philippine mobile/landline number to +63 E.164-ish format.
 * Accepts "0917 123 4567", "09171234567", "639171234567", "+639171234567",
 * "917-123-4567". Returns null when the input can't be a PH number.
 */
export function normalizePhonePH(raw: string): string | null {
  const digits = raw.replace(/[^\d+]/g, "");
  if (!digits) return null;

  let national: string;
  if (digits.startsWith("+63")) {
    national = digits.slice(3);
  } else if (digits.startsWith("63") && digits.length >= 12) {
    national = digits.slice(2);
  } else if (digits.startsWith("0")) {
    national = digits.slice(1);
  } else if (!digits.startsWith("+")) {
    national = digits;
  } else {
    return null; // non-PH country code
  }

  if (!/^\d+$/.test(national)) return null;
  // PH mobile: 10 digits starting with 9. Landlines (area code + number)
  // are 9–10 digits; accept both.
  if (national.length < 9 || national.length > 10) return null;
  if (national.length === 10 && !national.startsWith("9")) {
    // 10-digit numbers that aren't mobile: allow area-code landlines (e.g. 2x…)
    if (!/^[2-8]/.test(national)) return null;
  }

  return `+63${national}`;
}

/** "Dela Cruz, Juan" style display name. */
export function displayName(p: {
  first_name: string;
  last_name: string;
  nickname?: string | null;
}): string {
  const nick = p.nickname ? ` "${p.nickname}"` : "";
  return `${p.first_name}${nick} ${p.last_name}`;
}
