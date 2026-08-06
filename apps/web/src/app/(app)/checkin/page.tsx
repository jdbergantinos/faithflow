import Link from "next/link";
import { roleAtLeast } from "@faithflow/core";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { t } from "@/lib/i18n";
import { createSession, endSession } from "./actions";

export default async function CheckinPage() {
  const { supabase, role } = await requireRole("volunteer");
  const isStaff = roleAtLeast(role, "staff");

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);

  const [{ data: sessions }, { data: events }] = await Promise.all([
    supabase
      .from("checkin_sessions")
      .select("id, name, starts_at, ends_at, security_codes, checkins(count)")
      .order("starts_at", { ascending: false })
      .limit(30),
    isStaff
      ? supabase
          .from("events")
          .select("id, title")
          .gte("starts_at", yesterday.toISOString())
          .order("starts_at")
          .limit(50)
      : Promise.resolve({ data: [] as never[] }),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <h1 className="text-xl font-semibold">{t.checkin.title}</h1>

      {isStaff && (
        <Card>
          <CardHeader>
            <CardTitle>{t.checkin.newSession}</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              action={createSession}
              className="flex flex-wrap items-end gap-3"
            >
              <div className="flex min-w-56 flex-1 flex-col gap-2">
                <Label htmlFor="name">{t.checkin.sessionName}</Label>
                <Input
                  id="name"
                  name="name"
                  placeholder={t.checkin.sessionNamePlaceholder}
                  required
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="event_id">{t.checkin.linkedEvent}</Label>
                <NativeSelect id="event_id" name="event_id" className="w-52">
                  <option value="">{t.checkin.noEvent}</option>
                  {(events ?? []).map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.title}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <label className="flex items-center gap-2 pb-2 text-sm">
                <input
                  type="checkbox"
                  name="security_codes"
                  defaultChecked
                  className="size-4"
                />
                {t.checkin.securityCodes}
              </label>
              <Button type="submit" size="sm">
                {t.checkin.newSession}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {(sessions ?? []).length === 0 ? (
        <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
          {t.checkin.noSessions}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {(sessions ?? []).map((s) => {
            const active = s.ends_at === null;
            const count = s.checkins?.[0]?.count ?? 0;
            return (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"
              >
                <div className="flex flex-col">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    {s.name}
                    <Badge variant={active ? "default" : "outline"}>
                      {active ? t.checkin.active : t.checkin.ended}
                    </Badge>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {formatDateTime(s.starts_at)}{" "}
                    · {t.checkin.checkedInCount(count)}
                  </span>
                </div>
                <div className="flex gap-2">
                  {active && (
                    <>
                      <Button
                        size="sm"
                        render={<Link href={`/checkin/${s.id}/kiosk`} />}
                      >
                        {t.checkin.openKiosk}
                      </Button>
                      {isStaff && (
                        <form
                          action={async () => {
                            "use server";
                            await endSession(s.id);
                          }}
                        >
                          <Button type="submit" variant="outline" size="sm">
                            {t.checkin.endSession}
                          </Button>
                        </form>
                      )}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
