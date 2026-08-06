import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { installStarters, runNow, setWorkflowActive } from "./actions";

export default async function WorkflowsPage({
  searchParams,
}: {
  searchParams: Promise<{
    installed?: string;
    enqueued?: string;
    processed?: string;
  }>;
}) {
  const { supabase } = await requireRole("staff");
  const sp = await searchParams;

  const { data: workflows } = await supabase
    .from("workflows")
    .select(
      "id, name, trigger_type, trigger_config, is_active, workflow_steps(sort_order, action_type, action_config, wait_days), workflow_runs(count)",
    )
    .order("name");

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">{t.workflows.title}</h1>
          <p className="text-sm text-muted-foreground">
            {t.workflows.subtitle}
          </p>
        </div>
        <div className="flex gap-2">
          <form action={runNow}>
            <Button type="submit" variant="outline" size="sm">
              {t.workflows.runNow}
            </Button>
          </form>
          <form action={installStarters}>
            <Button type="submit" size="sm">
              {t.workflows.installStarters}
            </Button>
          </form>
        </div>
      </div>

      {sp.installed && (
        <Alert>
          <AlertDescription>{t.workflows.installed}</AlertDescription>
        </Alert>
      )}
      {sp.enqueued !== undefined && (
        <Alert>
          <AlertDescription>
            {t.workflows.ran(Number(sp.enqueued) || 0, Number(sp.processed) || 0)}
          </AlertDescription>
        </Alert>
      )}

      {(workflows ?? []).length === 0 ? (
        <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
          {t.workflows.empty}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {(workflows ?? []).map((wf) => {
            const steps = (wf.workflow_steps ?? []).sort(
              (a, b) => a.sort_order - b.sort_order,
            );
            const runCount = wf.workflow_runs?.[0]?.count ?? 0;
            return (
              <Card key={wf.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2">
                      {wf.name}
                      <Badge variant={wf.is_active ? "default" : "outline"}>
                        {wf.is_active ? t.workflows.active : t.workflows.paused}
                      </Badge>
                    </CardTitle>
                    <form
                      action={async () => {
                        "use server";
                        await setWorkflowActive(wf.id, !wf.is_active);
                      }}
                    >
                      <Button type="submit" variant="ghost" size="sm">
                        {wf.is_active
                          ? t.workflows.pause
                          : t.workflows.activate}
                      </Button>
                    </form>
                  </div>
                  <CardDescription>
                    {t.workflows.triggers[wf.trigger_type]} ·{" "}
                    {t.workflows.runs(runCount)}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ol className="flex flex-col gap-1 text-sm">
                    {steps.map((step) => (
                      <li key={step.sort_order} className="flex gap-2">
                        <span className="text-muted-foreground">
                          {step.sort_order}.
                        </span>
                        <span>
                          {t.workflows.actions[step.action_type]}
                          {typeof (step.action_config as { title?: string })
                            ?.title === "string" && (
                            <span className="text-muted-foreground">
                              {" "}
                              — &ldquo;
                              {
                                (step.action_config as { title?: string })
                                  .title
                              }
                              &rdquo;
                            </span>
                          )}
                          {typeof (step.action_config as { subject?: string })
                            ?.subject === "string" && (
                            <span className="text-muted-foreground">
                              {" "}
                              — &ldquo;
                              {
                                (step.action_config as { subject?: string })
                                  .subject
                              }
                              &rdquo;
                            </span>
                          )}
                          {step.wait_days > 0 && (
                            <span className="text-muted-foreground">
                              {" "}
                              · {t.workflows.waitDays(step.wait_days)}
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ol>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
