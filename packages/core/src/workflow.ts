// Workflow Engine (spec §4.3): trigger → condition → ordered steps.
// Pure step-advance semantics live here; the runner (app cron) does I/O.
//
// wait_days delays the FOLLOWING step: a step always executes when reached,
// then a positive wait_days pauses the run before the next step. This
// matches the spec example "create follow-up task → SMS after 3 days":
// [create_task(wait_days=3), send_sms].

export interface WorkflowStepDef {
  sort_order: number;
  action_type: "create_task" | "send_email" | "add_tag";
  action_config: Record<string, unknown>;
  wait_days: number;
}

export interface StepBatch {
  /** Steps to execute right now, in order. */
  execute: WorkflowStepDef[];
  /** Index the run should advance to. */
  nextStep: number;
  /** Days to wait before the next batch; null when the run is done. */
  waitDays: number | null;
  completed: boolean;
}

/**
 * Given the ordered steps and the run's current index, returns the batch
 * of steps due immediately and where the run lands afterwards.
 */
export function planStepBatch(
  steps: WorkflowStepDef[],
  currentStep: number,
): StepBatch {
  const ordered = [...steps].sort((a, b) => a.sort_order - b.sort_order);
  const execute: WorkflowStepDef[] = [];

  let i = currentStep;
  while (i < ordered.length) {
    const step = ordered[i];
    execute.push(step);
    i++;
    if (step.wait_days > 0 && i < ordered.length) {
      return { execute, nextStep: i, waitDays: step.wait_days, completed: false };
    }
  }

  return { execute, nextStep: i, waitDays: null, completed: true };
}

/** {{first_name}}-style template substitution for step configs. */
export function renderTemplate(
  template: string,
  vars: Record<string, string>,
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) =>
    key in vars ? vars[key] : `{{${key}}}`,
  );
}

/** Minimal HTML escaping for text destined for HTML email bodies. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Plain text → simple HTML email body: escape everything, then wrap each
 * line in <p>. The one place this conversion lives — the broadcast sender
 * and the workflow runner must both use it so person names or template
 * text can never inject raw HTML into outgoing email.
 */
export function textToEmailHtml(text: string): string {
  return text
    .split("\n")
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join("");
}
