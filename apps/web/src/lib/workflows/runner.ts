import { planStepBatch, renderTemplate, textToEmailHtml } from "@faithflow/core";
import { createAdminClient } from "@/lib/supabase/admin";
import { getEmailProvider } from "@/lib/email";
import { manilaDatePlusDays, todayManila } from "@/lib/dates";

const BATCH_LIMIT = 50;

type Admin = ReturnType<typeof createAdminClient>;

/**
 * The workflow runner: enqueues date-based workflows, then executes due
 * runs. Called from the cron route and from the "Run now" admin action
 * (scoped to one church there).
 */
export async function runWorkflows(churchId?: string) {
  const admin = createAdminClient();
  const enqueued = await enqueueDateBased(admin, churchId);
  const processed = await processDueRuns(admin, churchId);
  return { enqueued, processed };
}

async function enqueueDateBased(admin: Admin, churchId?: string) {
  let query = admin
    .from("workflows")
    .select("id, church_id, trigger_config")
    .eq("trigger_type", "date_based")
    .eq("is_active", true);
  if (churchId) query = query.eq("church_id", churchId);
  const { data: workflows } = await query;

  let enqueued = 0;
  const now = new Date();
  const today = todayManila(); // YYYY-MM-DD in church timezone
  const monthDay = today.slice(5); // MM-DD
  const yearStart = `${today.slice(0, 4)}-01-01`;
  const cutoff21 = new Date(now.getTime() - 21 * 86400_000).toISOString();
  const cutoff60 = new Date(now.getTime() - 60 * 86400_000).toISOString();

  for (const wf of workflows ?? []) {
    const rule = (wf.trigger_config as { rule?: string }).rule;

    if (rule === "birthday") {
      const { data: people } = await admin
        .from("people")
        .select("id, birthdate")
        .eq("church_id", wf.church_id)
        .is("archived_at", null)
        .not("birthdate", "is", null)
        .limit(2000);
      const celebrants = (people ?? []).filter(
        (p) => p.birthdate?.slice(5, 10) === monthDay,
      );
      for (const p of celebrants) {
        // once per year per person
        const { data: existing } = await admin
          .from("workflow_runs")
          .select("id")
          .eq("workflow_id", wf.id)
          .eq("person_id", p.id)
          .gte("created_at", yearStart)
          .limit(1);
        if ((existing ?? []).length === 0) {
          await admin.from("workflow_runs").insert({
            church_id: wf.church_id,
            workflow_id: wf.id,
            person_id: p.id,
          });
          enqueued++;
        }
      }
    }

    if (rule === "missed_3_sundays") {
      const { data: members } = await admin
        .from("people")
        .select("id, attendance(attended_at)")
        .eq("church_id", wf.church_id)
        .in("member_status", ["member", "regular"])
        .is("archived_at", null)
        .limit(2000);
      for (const p of members ?? []) {
        const latest = (p.attendance ?? [])
          .map((a) => a.attended_at)
          .sort()
          .at(-1);
        // never-attended people are onboarding, not lapsed — skip them
        if (!latest || latest > cutoff21) continue;
        const { data: existing } = await admin
          .from("workflow_runs")
          .select("id")
          .eq("workflow_id", wf.id)
          .eq("person_id", p.id)
          .gte("created_at", cutoff60)
          .limit(1);
        if ((existing ?? []).length === 0) {
          await admin.from("workflow_runs").insert({
            church_id: wf.church_id,
            workflow_id: wf.id,
            person_id: p.id,
          });
          enqueued++;
        }
      }
    }
  }
  return enqueued;
}

async function processDueRuns(admin: Admin, churchId?: string) {
  let query = admin
    .from("workflow_runs")
    .select(
      "id, church_id, workflow_id, person_id, current_step, workflows(name, is_active, workflow_steps(sort_order, action_type, action_config, wait_days)), people(id, first_name, last_name, email)",
    )
    .eq("status", "running")
    .lte("next_run_at", new Date().toISOString())
    .limit(BATCH_LIMIT);
  if (churchId) query = query.eq("church_id", churchId);
  const { data: runs } = await query;

  const provider = getEmailProvider();
  let processed = 0;

  for (const run of runs ?? []) {
    if (!run.workflows?.is_active || !run.people) {
      await admin
        .from("workflow_runs")
        .update({ status: "cancelled" })
        .eq("id", run.id);
      continue;
    }

    const steps = (run.workflows.workflow_steps ?? []).map((s) => ({
      sort_order: s.sort_order,
      action_type: s.action_type as "create_task" | "send_email" | "add_tag",
      action_config: (s.action_config ?? {}) as Record<string, unknown>,
      wait_days: s.wait_days,
    }));
    const batch = planStepBatch(steps, run.current_step);
    const vars = {
      first_name: run.people.first_name,
      last_name: run.people.last_name,
      full_name: `${run.people.first_name} ${run.people.last_name}`,
    };

    try {
      for (const step of batch.execute) {
        const cfg = step.action_config as Record<string, string | number>;

        if (step.action_type === "create_task") {
          const dueInDays = Number(cfg.due_in_days ?? 3);
          await admin.from("follow_up_tasks").insert({
            church_id: run.church_id,
            person_id: run.person_id,
            title: renderTemplate(String(cfg.title ?? "Follow up"), vars),
            details: cfg.details
              ? renderTemplate(String(cfg.details), vars)
              : null,
            due_date: manilaDatePlusDays(dueInDays),
            source: "workflow",
            workflow_run_id: run.id,
          });
        }

        if (step.action_type === "add_tag") {
          const tagName = String(cfg.tag_name ?? "").trim();
          if (tagName) {
            const { data: tag } = await admin
              .from("tags")
              .upsert(
                { church_id: run.church_id, name: tagName },
                { onConflict: "church_id,name" },
              )
              .select("id")
              .single();
            if (tag) {
              await admin.from("person_tags").upsert(
                {
                  church_id: run.church_id,
                  person_id: run.person_id,
                  tag_id: tag.id,
                },
                { onConflict: "person_id,tag_id" },
              );
            }
          }
        }

        if (step.action_type === "send_email") {
          const email = run.people.email;
          const subject = renderTemplate(String(cfg.subject ?? ""), vars);
          const body = renderTemplate(String(cfg.body ?? ""), vars);
          let status = "skipped_no_provider";
          let providerRef: string | null = null;
          if (email && provider.name !== "noop") {
            try {
              const result = await provider.send({
                to: email,
                subject,
                // escaped — person names / template text must never become HTML
                html: textToEmailHtml(body),
                text: body,
              });
              status = "sent";
              providerRef = result.providerRef;
            } catch {
              status = "failed";
            }
          } else if (!email) {
            status = "no_email";
          }
          await admin.from("message_log").insert({
            church_id: run.church_id,
            person_id: run.person_id,
            channel: "email",
            to_address: email ?? "-",
            body: subject,
            status,
            provider_ref: providerRef,
          });
        }
      }

      await admin
        .from("workflow_runs")
        .update(
          batch.completed
            ? { status: "completed", current_step: batch.nextStep }
            : {
                current_step: batch.nextStep,
                next_run_at: new Date(
                  Date.now() + (batch.waitDays ?? 1) * 86400_000,
                ).toISOString(),
              },
        )
        .eq("id", run.id);
      processed++;
    } catch {
      await admin
        .from("workflow_runs")
        .update({ status: "failed" })
        .eq("id", run.id);
    }
  }
  return processed;
}
