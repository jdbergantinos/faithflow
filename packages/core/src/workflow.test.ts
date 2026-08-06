import { describe, expect, it } from "vitest";
import {
  escapeHtml,
  planStepBatch,
  renderTemplate,
  textToEmailHtml,
  type WorkflowStepDef,
} from "./workflow";

const step = (
  sort: number,
  wait = 0,
  type: WorkflowStepDef["action_type"] = "create_task",
): WorkflowStepDef => ({
  sort_order: sort,
  action_type: type,
  action_config: {},
  wait_days: wait,
});

describe("planStepBatch", () => {
  it("runs all steps at once when nothing waits", () => {
    const batch = planStepBatch([step(1), step(2), step(3)], 0);
    expect(batch.execute).toHaveLength(3);
    expect(batch.completed).toBe(true);
    expect(batch.waitDays).toBeNull();
  });

  it("pauses after a step with wait_days when more steps remain", () => {
    const batch = planStepBatch([step(1, 3), step(2)], 0);
    expect(batch.execute).toHaveLength(1);
    expect(batch.nextStep).toBe(1);
    expect(batch.waitDays).toBe(3);
    expect(batch.completed).toBe(false);
  });

  it("resumes from the stored index", () => {
    const steps = [step(1, 3), step(2), step(3)];
    const batch = planStepBatch(steps, 1);
    expect(batch.execute.map((s) => s.sort_order)).toEqual([2, 3]);
    expect(batch.completed).toBe(true);
  });

  it("ignores a trailing wait (nothing left to delay)", () => {
    const batch = planStepBatch([step(1), step(2, 5)], 0);
    expect(batch.execute).toHaveLength(2);
    expect(batch.completed).toBe(true);
  });

  it("completes empty workflows immediately", () => {
    const batch = planStepBatch([], 0);
    expect(batch.execute).toHaveLength(0);
    expect(batch.completed).toBe(true);
  });
});

describe("renderTemplate", () => {
  it("substitutes known vars and leaves unknown ones", () => {
    expect(
      renderTemplate("Hi {{first_name}}, see you at {{event}}!", {
        first_name: "Juan",
      }),
    ).toBe("Hi Juan, see you at {{event}}!");
  });
});

describe("escapeHtml", () => {
  it("escapes all HTML-significant characters", () => {
    expect(escapeHtml(`<img src=x onerror="a&b('c')">`)).toBe(
      "&lt;img src=x onerror=&quot;a&amp;b(&#39;c&#39;)&quot;&gt;",
    );
  });
});

describe("textToEmailHtml", () => {
  it("wraps each line in <p> with content escaped", () => {
    expect(textToEmailHtml("Hi <Juan>,\nGod bless & see you!")).toBe(
      "<p>Hi &lt;Juan&gt;,</p><p>God bless &amp; see you!</p>",
    );
  });

  it("never lets an injected tag through from template vars", () => {
    const body = renderTemplate("Happy birthday, {{first_name}}!", {
      first_name: `<a href="https://evil.example">click</a>`,
    });
    expect(textToEmailHtml(body)).not.toContain("<a ");
  });
});
