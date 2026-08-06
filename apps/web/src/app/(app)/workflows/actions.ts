"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { runWorkflows } from "@/lib/workflows/runner";

// The five prebuilt automations from spec §7 Phase 3.
const STARTERS: {
  name: string;
  trigger_type:
    | "first_visit"
    | "milestone_reached"
    | "date_based"
    | "event_registered";
  trigger_config: Record<string, string>;
  steps: {
    action_type: "create_task" | "send_email" | "add_tag";
    action_config: Record<string, string | number>;
    wait_days: number;
  }[];
}[] = [
  {
    name: "First-Time Visitor Follow-up",
    trigger_type: "first_visit",
    trigger_config: {},
    steps: [
      {
        action_type: "create_task",
        action_config: {
          title: "Welcome call: {{full_name}}",
          details: "First-time visitor — call or text within the week.",
          due_in_days: 2,
        },
        wait_days: 3,
      },
      {
        action_type: "send_email",
        action_config: {
          subject: "So glad you visited us, {{first_name}}!",
          body: "Hi {{first_name}},\n\nThank you for worshipping with us last Sunday! We'd love to see you again.\n\nGod bless,\nThe Church Team",
        },
        wait_days: 0,
      },
    ],
  },
  {
    name: "New Believer Pathway",
    trigger_type: "milestone_reached",
    trigger_config: { milestone_key: "salvation" },
    steps: [
      {
        action_type: "add_tag",
        action_config: { tag_name: "New Believer" },
        wait_days: 0,
      },
      {
        action_type: "create_task",
        action_config: {
          title: "Enroll {{full_name}} in New Believers Class",
          due_in_days: 7,
        },
        wait_days: 0,
      },
    ],
  },
  {
    name: "Missed 3 Sundays",
    trigger_type: "date_based",
    trigger_config: { rule: "missed_3_sundays" },
    steps: [
      {
        action_type: "create_task",
        action_config: {
          title: "Check in on {{full_name}}",
          details: "No attendance recorded in 3+ weeks.",
          due_in_days: 3,
        },
        wait_days: 0,
      },
    ],
  },
  {
    name: "Event Follow-up",
    trigger_type: "event_registered",
    trigger_config: {},
    steps: [
      {
        action_type: "create_task",
        action_config: {
          title: "Post-event follow-up: {{full_name}}",
          due_in_days: 2,
        },
        wait_days: 1,
      },
      {
        action_type: "send_email",
        action_config: {
          subject: "Thanks for joining us, {{first_name}}!",
          body: "Hi {{first_name}},\n\nThanks for being part of the event — we hope it was a blessing!\n\nSee you again soon.",
        },
        wait_days: 0,
      },
    ],
  },
  {
    name: "Birthday Greeting",
    trigger_type: "date_based",
    trigger_config: { rule: "birthday" },
    steps: [
      {
        action_type: "send_email",
        action_config: {
          subject: "Happy birthday, {{first_name}}! 🎉",
          body: "Happy birthday, {{first_name}}!\n\nWe thank God for your life and pray this year overflows with His goodness.\n\nWith love,\nYour church family",
        },
        wait_days: 0,
      },
    ],
  },
];

export async function installStarters() {
  const { supabase, churchId } = await requireRole("staff");

  for (const starter of STARTERS) {
    const { data: existing } = await supabase
      .from("workflows")
      .select("id")
      .eq("name", starter.name)
      .maybeSingle();
    if (existing) continue;

    const { data: workflow } = await supabase
      .from("workflows")
      .insert({
        church_id: churchId,
        name: starter.name,
        trigger_type: starter.trigger_type,
        trigger_config: starter.trigger_config,
      })
      .select("id")
      .single();
    if (!workflow) continue;

    await supabase.from("workflow_steps").insert(
      starter.steps.map((step, i) => ({
        church_id: churchId,
        workflow_id: workflow.id,
        sort_order: i + 1,
        action_type: step.action_type,
        action_config: step.action_config,
        wait_days: step.wait_days,
      })),
    );
  }

  revalidatePath("/workflows");
  redirect("/workflows?installed=1");
}

export async function setWorkflowActive(workflowId: string, active: boolean) {
  const { supabase } = await requireRole("staff");
  await supabase
    .from("workflows")
    .update({ is_active: active })
    .eq("id", workflowId);
  revalidatePath("/workflows");
}

export async function runNow() {
  const { churchId } = await requireRole("staff");
  const result = await runWorkflows(churchId);
  revalidatePath("/workflows");
  redirect(`/workflows?enqueued=${result.enqueued}&processed=${result.processed}`);
}
