import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";
import { requireRole } from "@/lib/auth";
import { todayManila } from "@/lib/dates";
import { t } from "@/lib/i18n";
import { CopyLinkButton } from "./copy-link-button";
import {
  addBlockout,
  addPosition,
  createAssignment,
  createTeam,
  removeAssignment,
  removeBlockout,
} from "./actions";

export default async function VolunteersPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; detail?: string }>;
}) {
  const { supabase } = await requireRole("staff");
  const sp = await searchParams;

  const today = todayManila();
  const [
    { data: teams },
    { data: assignments },
    { data: people },
    { data: events },
    { data: blockouts },
  ] = await Promise.all([
    supabase
      .from("teams")
      .select("id, name, ministry_area, team_positions(id, name)")
      .order("name"),
    supabase
      .from("volunteer_assignments")
      .select(
        "id, serve_on, status, respond_token, people(id, first_name, last_name), teams(name), team_positions(name), events(title)",
      )
      .gte("serve_on", today)
      .order("serve_on")
      .limit(100),
    supabase
      .from("people")
      .select("id, first_name, last_name")
      .is("archived_at", null)
      .order("last_name")
      .limit(500),
    supabase
      .from("events")
      .select("id, title, starts_at")
      .gte("starts_at", new Date().toISOString())
      .order("starts_at")
      .limit(50),
    supabase
      .from("blockout_dates")
      .select("id, starts_on, ends_on, reason, people(first_name, last_name)")
      .gte("ends_on", today)
      .order("starts_on")
      .limit(50),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <h1 className="text-xl font-semibold">{t.volunteers.title}</h1>

      {sp.error === "conflict" && (
        <Alert variant="destructive">
          <AlertTitle>{t.volunteers.conflict}</AlertTitle>
          <AlertDescription>{sp.detail}</AlertDescription>
        </Alert>
      )}
      {sp.error === "invalid" && (
        <Alert variant="destructive">
          <AlertDescription>{t.auth.genericError}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Teams & positions */}
        <Card>
          <CardHeader>
            <CardTitle>{t.volunteers.teams}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {(teams ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t.volunteers.noTeams}
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {(teams ?? []).map((team) => (
                  <li key={team.id} className="rounded-md border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">
                        {team.name}
                        {team.ministry_area && (
                          <span className="ml-2 text-xs text-muted-foreground">
                            {team.ministry_area}
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {(team.team_positions ?? []).map((pos) => (
                        <Badge key={pos.id} variant="secondary">
                          {pos.name}
                        </Badge>
                      ))}
                      <form
                        action={addPosition.bind(null, team.id)}
                        className="flex items-center gap-1"
                      >
                        <Input
                          name="name"
                          placeholder={t.volunteers.positionName}
                          className="h-7 w-32 text-xs"
                        />
                        <Button type="submit" variant="ghost" size="xs">
                          {t.volunteers.addPosition}
                        </Button>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <form action={createTeam} className="flex flex-wrap items-end gap-2">
              <div className="flex min-w-40 flex-1 flex-col gap-2">
                <Label htmlFor="team-name">{t.volunteers.teamName}</Label>
                <Input id="team-name" name="name" required />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="ministry_area">{t.volunteers.ministryArea}</Label>
                <Input
                  id="ministry_area"
                  name="ministry_area"
                  placeholder="Worship"
                  className="w-36"
                />
              </div>
              <Button type="submit" variant="secondary" size="sm">
                {t.volunteers.addTeam}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Blockouts */}
        <Card>
          <CardHeader>
            <CardTitle>{t.volunteers.blockouts}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {(blockouts ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t.volunteers.noBlockouts}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {(blockouts ?? []).map((b) => (
                  <li
                    key={b.id}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <span>
                      {b.people?.first_name} {b.people?.last_name}
                      <span className="ml-2 text-xs text-muted-foreground">
                        {b.starts_on}
                        {b.ends_on !== b.starts_on && ` → ${b.ends_on}`}
                        {b.reason && ` · ${b.reason}`}
                      </span>
                    </span>
                    <form
                      action={async () => {
                        "use server";
                        await removeBlockout(b.id);
                      }}
                    >
                      <button
                        type="submit"
                        className="text-xs text-muted-foreground underline-offset-4 hover:underline"
                      >
                        {t.volunteers.remove}
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}

            <form action={addBlockout} className="grid grid-cols-2 gap-2">
              <NativeSelect name="person_id" className="col-span-2">
                {(people ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.last_name}, {p.first_name}
                  </option>
                ))}
              </NativeSelect>
              <Input name="starts_on" type="date" required />
              <Input name="ends_on" type="date" />
              <Input
                name="reason"
                placeholder={t.volunteers.reason}
                className="col-span-2"
              />
              <Button
                type="submit"
                variant="secondary"
                size="sm"
                className="col-span-2"
              >
                {t.volunteers.addBlockout}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Assignments */}
      <Card>
        <CardHeader>
          <CardTitle>{t.volunteers.assignments}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form
            action={createAssignment}
            className="grid grid-cols-2 items-end gap-2 md:grid-cols-6"
          >
            <div className="col-span-2 flex flex-col gap-2">
              <Label>{t.volunteers.person}</Label>
              <NativeSelect name="person_id">
                {(people ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.last_name}, {p.first_name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-2">
              <Label>{t.volunteers.team}</Label>
              <NativeSelect name="team_id">
                {(teams ?? []).map((tm) => (
                  <option key={tm.id} value={tm.id}>
                    {tm.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-2">
              <Label>{t.volunteers.event}</Label>
              <NativeSelect name="event_id">
                <option value="">{t.volunteers.noEventDate}</option>
                {(events ?? []).map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-2">
              <Label>{t.volunteers.serveOn}</Label>
              <Input name="serve_on" type="date" />
            </div>
            <Button type="submit" size="sm">
              {t.volunteers.addAssignment}
            </Button>
          </form>

          {(assignments ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t.volunteers.noAssignments}
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {(assignments ?? []).map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"
                >
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">
                      {a.people ? (
                        <Link
                          href={`/people/${a.people.id}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {a.people.first_name} {a.people.last_name}
                        </Link>
                      ) : (
                        "—"
                      )}{" "}
                      <Badge
                        variant={
                          a.status === "accepted"
                            ? "default"
                            : a.status === "declined"
                              ? "outline"
                              : "secondary"
                        }
                      >
                        {t.volunteers.statuses[a.status]}
                      </Badge>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {[a.teams?.name, a.team_positions?.name]
                        .filter(Boolean)
                        .join(" — ")}{" "}
                      · {a.serve_on}
                      {a.events?.title && ` · ${a.events.title}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CopyLinkButton token={a.respond_token} />
                    <form
                      action={async () => {
                        "use server";
                        await removeAssignment(a.id);
                      }}
                    >
                      <button
                        type="submit"
                        className="text-xs text-muted-foreground underline-offset-4 hover:underline"
                      >
                        {t.volunteers.remove}
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
