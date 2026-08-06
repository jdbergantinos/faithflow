import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { t } from "@/lib/i18n";
import { saveAttendance, updateMeeting } from "../../../actions";

export default async function MeetingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; meetingId: string }>;
  searchParams: Promise<{ message?: string }>;
}) {
  const { supabase } = await requireRole("group_leader");
  const { id: groupId, meetingId } = await params;
  const sp = await searchParams;

  const [{ data: meeting }, { data: attendance }] = await Promise.all([
    supabase
      .from("group_meetings")
      .select(
        "id, held_at, notes, prayer_requests, groups(id, name, group_members(person_id, people(id, first_name, last_name)))",
      )
      .eq("id", meetingId)
      .maybeSingle(),
    supabase
      .from("attendance")
      .select("person_id")
      .eq("context_type", "group_meeting")
      .eq("context_id", meetingId),
  ]);

  if (!meeting || !meeting.groups || meeting.groups.id !== groupId) notFound();

  const members = (meeting.groups.group_members ?? [])
    .map((m) => m.people)
    .filter((p): p is NonNullable<typeof p> => p !== null)
    .sort((a, b) => a.last_name.localeCompare(b.last_name));
  const presentIds = new Set((attendance ?? []).map((a) => a.person_id));

  const attend = saveAttendance.bind(null, groupId, meetingId);
  const update = updateMeeting.bind(null, groupId, meetingId);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon-sm"
          render={<Link href={`/groups/${groupId}`} />}
        >
          <ArrowLeft />
        </Button>
        <h1 className="text-xl font-semibold">
          {meeting.groups.name} ·{" "}
          {formatDateTime(meeting.held_at)}
        </h1>
      </div>

      {sp.message === "saved" && (
        <Alert>
          <AlertDescription>Saved.</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>
            {t.groups.attendance}{" "}
            <span className="text-sm font-normal text-muted-foreground">
              ({t.groups.attendedCount(presentIds.size, members.length)})
            </span>
          </CardTitle>
          <CardDescription>{t.groups.attendanceHint}</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={attend} className="flex flex-col gap-4">
            <ul className="flex flex-col divide-y">
              {members.map((p) => (
                <li key={p.id}>
                  {/* Big touch target — leaders do this from a phone. */}
                  <label className="flex cursor-pointer items-center gap-3 py-3">
                    <input
                      type="checkbox"
                      name="present"
                      value={p.id}
                      defaultChecked={presentIds.has(p.id)}
                      className="size-5"
                    />
                    <span className="text-sm">
                      {p.first_name} {p.last_name}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <Button type="submit">{t.groups.saveAttendance}</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.groups.meetingNotes}</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={update} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="notes">{t.groups.meetingNotes}</Label>
              <Textarea
                id="notes"
                name="notes"
                rows={3}
                defaultValue={meeting.notes ?? ""}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="prayer_requests">{t.groups.prayerRequests}</Label>
              <Textarea
                id="prayer_requests"
                name="prayer_requests"
                rows={3}
                defaultValue={meeting.prayer_requests ?? ""}
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="secondary">
                {t.common.save}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
