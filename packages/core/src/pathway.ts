// Pathway Engine (spec §4.3): evaluates a person's discipleship stage from
// milestone records and engagement flags. Pure function — the nightly
// recompute job and the UI both call this.

export interface StageCriteria {
  /** Milestone keys that must all be achieved. */
  milestones?: string[];
  in_group?: boolean;
  serving?: boolean;
  making_disciples?: boolean;
}

export interface PathwayStageDef {
  id: string;
  name: string;
  sort_order: number;
  criteria: StageCriteria;
}

export interface PersonEngagement {
  /** Achieved milestone keys. */
  milestones: Set<string>;
  inGroup: boolean;
  serving: boolean;
  makingDisciples: boolean;
}

function meetsCriteria(c: StageCriteria, e: PersonEngagement): boolean {
  if (c.milestones?.some((m) => !e.milestones.has(m))) return false;
  if (c.in_group && !e.inGroup) return false;
  if (c.serving && !e.serving) return false;
  if (c.making_disciples && !e.makingDisciples) return false;
  return true;
}

/**
 * Returns the highest stage (by sort_order) whose criteria are fully met,
 * or the first stage when none match. Stages with empty criteria always
 * match, so a pathway's first stage acts as the default.
 */
export function evaluateStage(
  stages: PathwayStageDef[],
  engagement: PersonEngagement,
): PathwayStageDef | null {
  const ordered = [...stages].sort((a, b) => a.sort_order - b.sort_order);
  if (ordered.length === 0) return null;

  let current: PathwayStageDef | null = null;
  for (const stage of ordered) {
    if (meetsCriteria(stage.criteria ?? {}, engagement)) current = stage;
  }
  return current ?? ordered[0];
}
