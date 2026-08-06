// Scheduling Engine (spec §4.3): volunteer conflict detection.
// Dates are calendar dates (yyyy-mm-dd) in the church's timezone; service
// time-of-day overlap is added when the Worship module lands (Phase 3).

export interface ExistingCommitment {
  /** yyyy-mm-dd the person already serves. */
  date: string;
  /** e.g. "Worship Team — Vocalist" for the conflict message. */
  label: string;
}

export interface BlockoutRange {
  starts_on: string; // yyyy-mm-dd inclusive
  ends_on: string; // yyyy-mm-dd inclusive
  reason?: string | null;
}

export interface SchedulingConflict {
  type: "blockout" | "double_booked";
  message: string;
}

export function findSchedulingConflicts(
  serveOn: string,
  commitments: ExistingCommitment[],
  blockouts: BlockoutRange[],
): SchedulingConflict[] {
  const conflicts: SchedulingConflict[] = [];

  for (const b of blockouts) {
    if (serveOn >= b.starts_on && serveOn <= b.ends_on) {
      conflicts.push({
        type: "blockout",
        message: `Blocked out ${b.starts_on} to ${b.ends_on}${b.reason ? ` (${b.reason})` : ""}`,
      });
    }
  }

  for (const c of commitments) {
    if (c.date === serveOn) {
      conflicts.push({
        type: "double_booked",
        message: `Already serving that day: ${c.label}`,
      });
    }
  }

  return conflicts;
}
