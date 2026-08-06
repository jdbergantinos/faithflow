import Link from "next/link";
import { redirect } from "next/navigation";
import { roleAtLeast, displayName } from "@faithflow/core";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireChurch } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { t } from "@/lib/i18n";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { supabase, role } = await requireChurch();
  // Search reads across staff-scoped tables; members use their portal.
  if (!roleAtLeast(role, "staff")) redirect("/me");

  const raw = (await searchParams).q ?? "";
  const q = raw.trim();

  // sanitise for PostgREST filters: strip chars that break .or()/ilike
  const safe = q.replace(/[(),.%_*\\]/g, " ").trim();
  const like = `%${safe}%`;
  const star = `*${safe}*`;
  const hasQuery = safe.length >= 1;

  const [people, groups, events, sermons] = hasQuery
    ? await Promise.all([
        supabase
          .from("people")
          .select("id, first_name, last_name, nickname, email")
          .is("archived_at", null)
          .or(
            `first_name.ilike.${star},last_name.ilike.${star},email.ilike.${star},nickname.ilike.${star}`,
          )
          .limit(8),
        supabase
          .from("groups")
          .select("id, name, type")
          .is("archived_at", null)
          .ilike("name", like)
          .limit(8),
        supabase
          .from("events")
          .select("id, title, starts_at")
          .ilike("title", like)
          .order("starts_at", { ascending: false })
          .limit(8),
        supabase
          .from("sermons")
          .select("id, title, speaker, preached_on")
          .or(`title.ilike.${star},speaker.ilike.${star}`)
          .order("preached_on", { ascending: false })
          .limit(8),
      ]).then((r) => r.map((x) => x.data ?? []))
    : [[], [], [], []];

  const total =
    people.length + groups.length + events.length + sermons.length;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <form action="/search" className="flex gap-2">
        <input
          name="q"
          defaultValue={q}
          autoFocus
          placeholder={t.common.searchPlaceholder}
          className="h-10 flex-1 rounded-lg border border-input bg-card px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
      </form>

      {!hasQuery ? (
        <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
          {t.search.typeToSearch}
        </p>
      ) : total === 0 ? (
        <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
          {t.search.noResults}
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {(people as { id: string; first_name: string; last_name: string; nickname: string | null; email: string | null }[])
            .length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">{t.search.people}</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col divide-y">
                  {(people as { id: string; first_name: string; last_name: string; nickname: string | null; email: string | null }[]).map(
                    (p) => (
                      <li key={p.id} className="py-2 text-sm">
                        <Link
                          href={`/people/${p.id}`}
                          className="font-medium underline-offset-4 hover:underline"
                        >
                          {displayName(p)}
                        </Link>
                        {p.email && (
                          <span className="ml-2 text-xs text-muted-foreground">
                            {p.email}
                          </span>
                        )}
                      </li>
                    ),
                  )}
                </ul>
              </CardContent>
            </Card>
          )}

          {(groups as { id: string; name: string; type: string }[]).length >
            0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">{t.search.groups}</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col divide-y">
                  {(groups as { id: string; name: string; type: string }[]).map(
                    (g) => (
                      <li key={g.id} className="py-2 text-sm">
                        <Link
                          href={`/groups/${g.id}`}
                          className="font-medium underline-offset-4 hover:underline"
                        >
                          {g.name}
                        </Link>
                        <span className="ml-2 text-xs text-muted-foreground">
                          {t.groups.types[g.type as keyof typeof t.groups.types]}
                        </span>
                      </li>
                    ),
                  )}
                </ul>
              </CardContent>
            </Card>
          )}

          {(events as { id: string; title: string; starts_at: string }[])
            .length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">{t.search.events}</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col divide-y">
                  {(events as { id: string; title: string; starts_at: string }[]).map(
                    (e) => (
                      <li key={e.id} className="py-2 text-sm">
                        <Link
                          href={`/events/${e.id}`}
                          className="font-medium underline-offset-4 hover:underline"
                        >
                          {e.title}
                        </Link>
                        <span className="ml-2 text-xs text-muted-foreground">
                          {formatDate(e.starts_at)}
                        </span>
                      </li>
                    ),
                  )}
                </ul>
              </CardContent>
            </Card>
          )}

          {(sermons as { id: string; title: string; speaker: string | null; preached_on: string }[])
            .length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">{t.search.sermons}</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col divide-y">
                  {(sermons as { id: string; title: string; speaker: string | null; preached_on: string }[]).map(
                    (s) => (
                      <li key={s.id} className="py-2 text-sm">
                        <Link
                          href={`/sermons`}
                          className="font-medium underline-offset-4 hover:underline"
                        >
                          {s.title}
                        </Link>
                        <span className="ml-2 text-xs text-muted-foreground">
                          {[s.speaker, formatDate(s.preached_on)]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </li>
                    ),
                  )}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
