// Server components render on UTC boxes (Vercel), so every displayed
// date/time must pin the church timezone explicitly. Church-specific
// timezones (churches.timezone) can be threaded through later; the
// launch market is PH-only (spec: Asia/Manila default).

const TZ = "Asia/Manila";

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: TZ,
  });
}

export function formatDateTimeFull(iso: string): string {
  return new Date(iso).toLocaleString("en-PH", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: TZ,
  });
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-PH", {
    dateStyle: "medium",
    timeZone: TZ,
  });
}

// en-CA formats as YYYY-MM-DD, matching Postgres DATE columns. Server code
// must use these (not new Date().toISOString().slice(0, 10), which is UTC
// "today" and lands on yesterday for most Manila working hours).

/** Today's date (YYYY-MM-DD) in the church timezone. */
export function todayManila(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

/** The date N days from now (YYYY-MM-DD) in the church timezone. */
export function manilaDatePlusDays(days: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(
    new Date(Date.now() + days * 86_400_000),
  );
}

// <input type="datetime-local"> values carry no timezone. Servers run on
// UTC (Vercel), so parsing them with new Date() silently shifts every
// event by 8 hours. These two helpers pin the round-trip to Manila
// wall-clock time (PH is fixed UTC+8, no DST).

/**
 * Datetime-local form value ("2026-07-11T19:00") interpreted as Manila
 * wall-clock time → UTC ISO instant. Returns null when unparseable;
 * values that already carry an explicit zone are respected as-is.
 */
export function manilaLocalToIso(value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(v);
  const isLocal = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(v);
  const candidate = !hasZone && isLocal ? `${v}+08:00` : v;
  const ms = Date.parse(candidate);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

/** ISO instant → datetime-local form value in Manila wall-clock time. */
export function isoToManilaLocalInput(iso?: string | null): string {
  if (!iso) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** ISO instant → the calendar date (YYYY-MM-DD) it falls on in Manila. */
export function isoToManilaDate(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(
    new Date(iso),
  );
}

/** Hour of day (0–23) in the church timezone — greeting logic. */
export function manilaHour(): number {
  return Number(
    new Intl.DateTimeFormat("en-PH", {
      timeZone: TZ,
      hour: "numeric",
      hourCycle: "h23",
    }).format(new Date()),
  );
}

/** Weekday name ("Saturday") in the church timezone. */
export function manilaWeekday(): string {
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: TZ,
    weekday: "long",
  }).format(new Date());
}
