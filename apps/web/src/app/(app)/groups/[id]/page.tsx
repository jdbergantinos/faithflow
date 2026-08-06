import Link from "next/link";
import { notFound } from "next/navigation";
import { roleAtLeast } from "@faithflow/core";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { t } from "@/lib/i18n";
import { GroupFields } from "../group-fields";
import {
  addGroupMember,
  createMeeting,
  removeGroupMember,
  respondJoinRequest,
  setGroupArchived,
  updateGroup,
} from "../actions";

export default async function GroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ message?: string; error?: string }>;
}) {
  const { supabase, role } = await requireRole("group_leader");
  const { id } = await params;
  const sp = await searchParams;
  const isStaff = roleAtLeast(role, "staff");

  const [{ data: group }, { data: people }, { data: joinRequests }] =
    await Promise.all([
      supabase
        .from("groups")
        .select(
          "*, group_members(id, role, person_id, people(id, first_name, last_name, phone)), group_meetings(id, held_at, notes)",
        )
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("people")
        .select("id, first_name, last_name")
        .is("archived_at", null)
        .order("last_name")
        .limit(500),
      supabase
        .from("group_join_requests")
        .select("id, message, created_at, people(first_name, last_name)")
        .eq("group_id", id)
        .eq("status", "pending")
        .order("created_at"),
    ]);

  if (!group) notFound();

  const members = (group.group_members ?? []).sort((a, b) =>
    (a.people?.last_name ?? "").localeCompare(b.people?.last_name ?? ""),
  );
  const meetings = (group.group_meetings ?? []).sort((a, b) =>
    b.held_at.localeCompare(a.held_at),
  );
  const memberIds = new Set(members.map((m) => m.person_id));
  const addable = (people ?? []).filter((p) => !memberIds.has(p.id));

  const update = updateGroup.bind(null, group.id);
  const addMember = addGroupMember.bind(null, group.id);
  const recordMeeting = createMeeting.bind(null, group.id);
  const isArchived = group.archived_at !== null;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          {group.name}
          <Badge variant="secondary">{t.groups.types[group.type]}</Badge>
          {isArchived && <Badge variant="outline">{t.groups.archived}</Badge>}
        </h1>
        {isStaff && (
          <form
            action={async () => {
              "use server";
              await setGroupArchived(group.id, !isArchived);
            }}
          >
            <Button variant="outline" size="sm" type="submit">
              {isArchived ? t.people.restore : t.groups.archive}
            </Button>
          </form>
        )}
      </div>

      {sp.message === "saved" && (
        <Alert>
          <AlertDescription>Saved.</AlertDescription>
        </Alert>
      )}
      {sp.error && (
        <Alert variant="destructive">
          <AlertDescription>{t.auth.genericError}</AlertDescription>
        </Alert>
      )}

      {(joinRequests ?? []).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t.groups.joinRequests}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-3">
              {(joinRequests ?? []).map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  <span>
                    <span className="font-medium">
                      {r.people?.first_name} {r.people?.last_name}
                    </span>
                    {r.message && (
                      <span className="block text-xs text-muted-foreground">
                        “{r.message}”
                      </span>
                    )}
                    <span className="block text-xs text-muted-foreground">
                      {formatDateTime(r.created_at)}
                    </span>
                  </span>
                  <span className="flex gap-1">
                    <form
                      action={async () => {
                        "use server";
                        await respondJoinRequest(group.id, r.id, true);
                      }}
                    >
                      <Button type="submit" size="xs">
                        {t.groups.approveRequest}
                      </Button>
                    </form>
                    <form
                      action={async () => {
                        "use server";
                        await respondJoinRequest(group.id, r.id, false);
                      }}
                    >
                      <Button type="submit" variant="outline" size="xs">
                        {t.groups.declineRequest}
                      </Button>
                    </form>
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {isStaff && (
          <Card>
            <CardHeader>
              <CardTitle>{t.nav.settings}</CardTitle>
            </CardHeader>
            <CardContent>
              <form action={update} className="flex flex-col gap-4">
                <GroupFields defaults={group} people={people ?? []} />
                <div className="flex justify-end">
                  <Button type="submit">{t.common.save}</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>
                {t.groups.members}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  ({members.length})
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {members.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t.groups.noMembers}
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {members.map((m) => (
                    <li
                      key={m.id}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <span>
                        {m.people ? (
                          <Link
                            href={`/people/${m.people.id}`}
                            className="underline-offset-4 hover:underline"
                          >
                            {m.people.first_name} {m.people.last_name}
                          </Link>
                        ) : (
                          "—"
                        )}{" "}
                        {m.role !== "member" && (
                          <Badge variant="outline">
                            {t.groups.roles[m.role]}
                          </Badge>
                        )}
                      </span>
                      <form
                        action={async () => {
                          "use server";
                          await removeGroupMember(group.id, m.id);
                        }}
                      >
                        <button
                          type="submit"
                          className="text-xs text-muted-foreground underline-offset-4 hover:underline"
                        >
                          {t.groups.removeMember}
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              )}

              <form action={addMember} className="flex flex-wrap gap-2">
                <NativeSelect name="person_id" className="min-w-40 flex-1">
                  {addable.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.last_name}, {p.first_name}
                    </option>
                  ))}
                </NativeSelect>
                <NativeSelect name="role" defaultValue="member" className="w-32">
                  {Object.entries(t.groups.roles).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </NativeSelect>
                <Button type="submit" variant="secondary" size="sm">
                  {t.groups.addMember}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t.groups.meetings}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <form action={recordMeeting} className="flex flex-wrap items-end gap-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="held_at">{t.groups.meetingDate}</Label>
                  <Input
                    id="held_at"
                    name="held_at"
                    type="datetime-local"
                    required
                  />
                </div>
                <Button type="submit" size="sm">
                  {t.groups.recordMeeting}
                </Button>
              </form>

              {meetings.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t.groups.noMeetings}
                </p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {meetings.map((m) => (
                    <li key={m.id} className="text-sm">
                      <Link
                        href={`/groups/${group.id}/meetings/${m.id}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {formatDateTime(m.held_at)}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
