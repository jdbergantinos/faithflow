import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { requireRole } from "@/lib/auth";
import { t } from "@/lib/i18n";

interface TreePerson {
  id: string;
  first_name: string;
  last_name: string;
}

interface TreeNode {
  person: TreePerson;
  children: TreeNode[];
}

function buildForest(
  relationships: { discipler_id: string; disciple_id: string }[],
  peopleById: Map<string, TreePerson>,
): TreeNode[] {
  const childrenOf = new Map<string, string[]>();
  const disciples = new Set<string>();
  for (const r of relationships) {
    childrenOf.set(r.discipler_id, [
      ...(childrenOf.get(r.discipler_id) ?? []),
      r.disciple_id,
    ]);
    disciples.add(r.disciple_id);
  }

  const build = (id: string, seen: Set<string>): TreeNode | null => {
    const person = peopleById.get(id);
    if (!person || seen.has(id)) return null;
    const nextSeen = new Set(seen).add(id);
    const children = (childrenOf.get(id) ?? [])
      .map((c) => build(c, nextSeen))
      .filter((n): n is TreeNode => n !== null)
      .sort((a, b) => a.person.last_name.localeCompare(b.person.last_name));
    return { person, children };
  };

  // Roots: disciplers who are not themselves someone's disciple.
  return [...childrenOf.keys()]
    .filter((id) => !disciples.has(id))
    .map((id) => build(id, new Set()))
    .filter((n): n is TreeNode => n !== null)
    .sort((a, b) => a.person.last_name.localeCompare(b.person.last_name));
}

function TreeBranch({ node, depth }: { node: TreeNode; depth: number }) {
  return (
    <li>
      <Link
        href={`/people/${node.person.id}`}
        className="text-sm underline-offset-4 hover:underline"
      >
        {node.person.first_name} {node.person.last_name}
      </Link>
      {node.children.length > 0 && depth < 10 && (
        <ul className="ml-4 flex flex-col gap-1 border-l pl-3 pt-1">
          {node.children.map((child) => (
            <TreeBranch key={child.person.id} node={child} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}

export default async function DiscipleshipPage() {
  const { supabase } = await requireRole("staff");

  const [{ data: pathway }, { data: progress }, { data: rels }, { data: people }] =
    await Promise.all([
      supabase
        .from("pathways")
        .select("id, name, pathway_stages(id, name, sort_order)")
        .eq("is_default", true)
        .maybeSingle(),
      supabase
        .from("person_pathway_progress")
        .select("current_stage_id, pathway_id"),
      supabase
        .from("discipleship_relationships")
        .select("discipler_id, disciple_id")
        .is("ended_at", null),
      supabase
        .from("people")
        .select("id, first_name, last_name")
        .is("archived_at", null)
        .limit(2000),
    ]);

  const stages = (pathway?.pathway_stages ?? []).sort(
    (a, b) => a.sort_order - b.sort_order,
  );
  const stageCounts = new Map<string, number>();
  for (const p of progress ?? []) {
    if (p.pathway_id !== pathway?.id || !p.current_stage_id) continue;
    stageCounts.set(
      p.current_stage_id,
      (stageCounts.get(p.current_stage_id) ?? 0) + 1,
    );
  }
  const maxCount = Math.max(1, ...stageCounts.values());

  const peopleById = new Map(
    (people ?? []).map((p) => [p.id, p as TreePerson]),
  );
  const forest = buildForest(rels ?? [], peopleById);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <h1 className="text-xl font-semibold">{t.discipleship.title}</h1>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>
              {t.discipleship.funnel}
              {pathway && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  {pathway.name}
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stages.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t.discipleship.funnelEmpty}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {stages.map((s) => {
                  const count = stageCounts.get(s.id) ?? 0;
                  return (
                    <li key={s.id} className="flex items-center gap-2">
                      <span className="w-28 shrink-0 text-sm">{s.name}</span>
                      <div className="h-5 flex-1 overflow-hidden rounded bg-muted">
                        <div
                          className="h-full rounded bg-primary/70"
                          style={{ width: `${(count / maxCount) * 100}%` }}
                        />
                      </div>
                      <span className="w-8 text-right text-sm text-muted-foreground">
                        {count}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              {t.discipleship.tree}{" "}
              <Badge variant="secondary">
                {t.discipleship.peopleCount(rels?.length ?? 0)}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {forest.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t.discipleship.treeEmpty}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {forest.map((node) => (
                  <TreeBranch key={node.person.id} node={node} depth={0} />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
