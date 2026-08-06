import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/native-select";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/lib/i18n";
import {
  addMilestone,
  endRelationship,
  removeMilestone,
  setDiscipler,
  setPersonStage,
} from "../../discipleship/actions";

/** Self-fetching discipleship section for the person profile page. */
export async function DiscipleshipCard({ personId }: { personId: string }) {
  const supabase = await createClient();

  const [
    { data: pathway },
    { data: progress },
    { data: milestones },
    { data: defs },
    { data: disciplerRel },
    { data: discipleRels },
    { data: people },
  ] = await Promise.all([
    supabase
      .from("pathways")
      .select("id, name, pathway_stages(id, name, sort_order)")
      .eq("is_default", true)
      .maybeSingle(),
    supabase
      .from("person_pathway_progress")
      .select("pathway_id, current_stage_id")
      .eq("person_id", personId),
    supabase
      .from("person_milestones")
      .select("id, achieved_on, milestone_defs(id, label)")
      .eq("person_id", personId),
    supabase.from("milestone_defs").select("id, key, label").order("label"),
    supabase
      .from("discipleship_relationships")
      .select("id, discipler:people!discipleship_relationships_discipler_id_fkey(id, first_name, last_name)")
      .eq("disciple_id", personId)
      .is("ended_at", null)
      .eq("type", "mentoring")
      .maybeSingle(),
    supabase
      .from("discipleship_relationships")
      .select("id, disciple:people!discipleship_relationships_disciple_id_fkey(id, first_name, last_name)")
      .eq("discipler_id", personId)
      .is("ended_at", null),
    supabase
      .from("people")
      .select("id, first_name, last_name")
      .is("archived_at", null)
      .neq("id", personId)
      .order("last_name")
      .limit(500),
  ]);

  const stages = (pathway?.pathway_stages ?? []).sort(
    (a, b) => a.sort_order - b.sort_order,
  );
  const currentStageId = progress?.find(
    (p) => p.pathway_id === pathway?.id,
  )?.current_stage_id;
  const achievedDefIds = new Set(
    (milestones ?? []).map((m) => m.milestone_defs?.id).filter(Boolean),
  );
  const addableDefs = (defs ?? []).filter((d) => !achievedDefIds.has(d.id));

  const stageAction = setPersonStage.bind(null, personId);
  const milestoneAction = addMilestone.bind(null, personId);
  const disciplerAction = setDiscipler.bind(null, personId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.discipleship.title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {pathway && (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">{t.discipleship.stage}</p>
            <form action={stageAction} className="flex gap-2">
              <input type="hidden" name="pathway_id" value={pathway.id} />
              <NativeSelect
                name="stage_id"
                defaultValue={currentStageId ?? ""}
                className="flex-1"
              >
                <option value="">{t.discipleship.noStage}</option>
                {stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.sort_order}. {s.name}
                  </option>
                ))}
              </NativeSelect>
              <Button type="submit" variant="secondary" size="sm">
                {t.discipleship.setStage}
              </Button>
            </form>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">{t.discipleship.milestones}</p>
          {(milestones ?? []).length > 0 && (
            <ul className="flex flex-col gap-1">
              {(milestones ?? []).map((m) => (
                <li
                  key={m.id}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <span>
                    {m.milestone_defs?.label}{" "}
                    <span className="text-xs text-muted-foreground">
                      {m.achieved_on}
                    </span>
                  </span>
                  <form
                    action={async () => {
                      "use server";
                      await removeMilestone(personId, m.id);
                    }}
                  >
                    <button
                      type="submit"
                      className="text-xs text-muted-foreground underline-offset-4 hover:underline"
                    >
                      {t.discipleship.removeMilestone}
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          {addableDefs.length > 0 && (
            <form action={milestoneAction} className="flex flex-wrap gap-2">
              <NativeSelect
                name="milestone_def_id"
                className="min-w-36 flex-1"
              >
                {addableDefs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </NativeSelect>
              <Input name="achieved_on" type="date" className="w-36" />
              <Button type="submit" variant="secondary" size="sm">
                {t.discipleship.addMilestone}
              </Button>
            </form>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">{t.discipleship.discipler}</p>
          {disciplerRel?.discipler ? (
            <div className="flex items-center justify-between gap-2 text-sm">
              <Link
                href={`/people/${disciplerRel.discipler.id}`}
                className="underline-offset-4 hover:underline"
              >
                {disciplerRel.discipler.first_name}{" "}
                {disciplerRel.discipler.last_name}
              </Link>
              <form
                action={async () => {
                  "use server";
                  await endRelationship(personId, disciplerRel.id);
                }}
              >
                <button
                  type="submit"
                  className="text-xs text-muted-foreground underline-offset-4 hover:underline"
                >
                  {t.discipleship.endRelationship}
                </button>
              </form>
            </div>
          ) : (
            <form action={disciplerAction} className="flex gap-2">
              <NativeSelect name="discipler_id" className="flex-1">
                {(people ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.last_name}, {p.first_name}
                  </option>
                ))}
              </NativeSelect>
              <Button type="submit" variant="secondary" size="sm">
                {t.discipleship.setDiscipler}
              </Button>
            </form>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">{t.discipleship.disciples}</p>
          {(discipleRels ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t.discipleship.noDisciples}
            </p>
          ) : (
            <ul className="flex flex-col gap-1">
              {(discipleRels ?? []).map(
                (r) =>
                  r.disciple && (
                    <li key={r.id} className="flex items-center gap-1 text-sm">
                      <Link
                        href={`/people/${r.disciple.id}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {r.disciple.first_name} {r.disciple.last_name}
                      </Link>
                    </li>
                  ),
              )}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
