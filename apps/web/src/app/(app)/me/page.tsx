import Link from "next/link";
import {
  CalendarHeart,
  Music4,
  PlayCircle,
  Search,
  Sun,
  Sunrise,
  Sunset,
} from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requireChurch } from "@/lib/auth";
import {
  formatDate,
  formatDateTime,
  manilaDatePlusDays,
  manilaHour,
  manilaWeekday,
  todayManila,
} from "@/lib/dates";
import { getT } from "@/lib/i18n/server";
import { NativeSelect } from "@/components/native-select";
import { Textarea } from "@/components/ui/textarea";
import {
  cancelRsvp,
  deletePrayer,
  markAllNotificationsRead,
  postPrayer,
  requestGroupJoin,
  respondToMyAssignment,
  rsvpToEvent,
  setPrayerAnswered,
  startConversation,
  togglePray,
  updateMyProfile,
} from "./actions";
import { GroupBrowser, type OpenGroup } from "./group-browser";
import { DirectorySearch, type DirectoryPerson } from "./directory-search";

function peso(cents: number) {
  return `₱${(cents / 100).toLocaleString("en-PH", { minimumFractionDigits: 2 })}`;
}

const TABS = [
  "overview",
  "announcements",
  "watch",
  "prayer",
  "messages",
  "groups",
  "directory",
  "schedule",
  "notifications",
] as const;
type Tab = (typeof TABS)[number];

const DAY_INDEX: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

/** Next `count` dates (YYYY-MM-DD, Manila) falling on the given weekday. */
function nextOccurrences(day: string, from: string, count: number): string[] {
  const target = DAY_INDEX[day];
  if (target === undefined) return [];
  const start = new Date(`${from}T00:00:00+08:00`);
  const out: string[] = [];
  for (let i = 0; i < 7 * count && out.length < count; i++) {
    const d = new Date(start.getTime() + i * 86_400_000);
    if (d.getUTCDay() === (target + 0) % 7) {
      // convert back to Manila calendar date
      out.push(
        new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(d),
      );
    }
  }
  return out;
}

interface ScheduleEntry {
  date: string; // YYYY-MM-DD
  sort: string;
  title: string;
  detail: string;
  kind: "event" | "meeting";
  href?: string;
  eventId?: string;
  registrationOpen?: boolean;
  rsvpStatus?: string;
}

// Member portal: overview, announcements, group/class browser,
// opt-in directory, activity schedule, notifications.
export default async function MePage({
  searchParams,
}: {
  searchParams: Promise<{
    message?: string;
    error?: string;
    tab?: string;
    rsvp?: string;
  }>;
}) {
  const { supabase, user, churchId } = await requireChurch();
  const sp = await searchParams;
  const t = await getT();
  const tab: Tab = (TABS as readonly string[]).includes(sp.tab ?? "")
    ? (sp.tab as Tab)
    : "overview";

  const { data: membership } = await supabase
    .from("church_memberships")
    .select("person_id, churches(slug, name)")
    .eq("user_id", user.id)
    .eq("church_id", churchId)
    .single();

  if (!membership?.person_id) {
    return (
      <div className="mx-auto w-full max-w-2xl">
        <h1 className="mb-4 text-xl font-semibold">{t.portal.title}</h1>
        <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
          {t.portal.notLinked}
        </p>
      </div>
    );
  }

  const personId = membership.person_id;
  const slug = membership.churches?.slug;
  const today = todayManila();
  const yearStart = `${today.slice(0, 4)}-01-01`;

  const [
    { data: me },
    { data: myGroups },
    { data: myGiving },
    { data: myAssignments },
    { data: events },
    { data: announcements },
    { data: notifications },
    { data: openGroups },
    { data: directory },
  ] = await Promise.all([
    supabase
      .from("people")
      .select(
        "first_name, last_name, nickname, email, phone, birthdate, directory_visible",
      )
      .eq("id", personId)
      .maybeSingle(),
    supabase
      .from("group_members")
      .select("role, groups(id, name, meeting_day, meeting_time, location)")
      .eq("person_id", personId)
      .is("left_at", null),
    // always fetched: the hero stat chip shows the year total on every tab
    supabase
      .from("donations")
      .select("amount_cents, given_at, funds(name)")
      .eq("person_id", personId)
      .gte("given_at", yearStart)
      .order("given_at", { ascending: false })
      .limit(50),
    supabase
      .from("volunteer_assignments")
      .select(
        "id, status, serve_on, teams(name), team_positions(name), events(title)",
      )
      .eq("person_id", personId)
      .gte("serve_on", today)
      .order("serve_on"),
    supabase
      .from("events")
      .select("id, title, starts_at, location, visibility, registration_open")
      .gte("starts_at", new Date().toISOString())
      .order("starts_at")
      .limit(20),
    tab === "announcements" || tab === "overview"
      ? supabase
          .from("announcements")
          .select("id, title, body, published_at")
          .order("published_at", { ascending: false })
          .limit(20)
      : Promise.resolve({ data: [] as never[] }),
    supabase
      .from("notifications")
      .select("id, type, title, body, href, read_at, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
    tab === "groups"
      ? supabase.rpc("get_open_groups")
      : Promise.resolve({ data: [] as never[] }),
    tab === "directory"
      ? supabase.rpc("get_member_directory")
      : Promise.resolve({ data: [] as never[] }),
  ]);

  const { data: conversations } =
    tab === "messages"
      ? await supabase
          .from("conversations")
          .select("id, subject, category, status, last_message_at")
          .order("last_message_at", { ascending: false })
          .limit(50)
      : { data: [] as never[] };

  const [{ data: sermons }, { data: watchProgress }] =
    tab === "watch"
      ? await Promise.all([
          supabase
            .from("sermons")
            .select("id, title, speaker, series, preached_on, video_url")
            .order("preached_on", { ascending: false })
            .limit(30),
          supabase
            .from("sermon_progress")
            .select("sermon_id, updated_at, completed")
            .order("updated_at", { ascending: false })
            .limit(4),
        ])
      : [{ data: [] as never[] }, { data: [] as never[] }];

  const sermonById = new Map((sermons ?? []).map((s) => [s.id, s]));
  const keepWatching = (watchProgress ?? [])
    .map((p) => ({ ...sermonById.get(p.sermon_id), completed: p.completed }))
    .filter((s): s is NonNullable<typeof s> & { id: string } => Boolean(s.id));

  const [{ data: prayers }, { data: myReactions }] =
    tab === "prayer"
      ? await Promise.all([
          supabase
            .from("prayer_requests")
            .select(
              "id, body, is_anonymous, visibility, status, pray_count, person_id, created_at, people(first_name, last_name)",
            )
            .order("created_at", { ascending: false })
            .limit(50),
          supabase.from("prayer_reactions").select("prayer_id"),
        ])
      : [{ data: [] as never[] }, { data: [] as never[] }];
  const prayedSet = new Set((myReactions ?? []).map((r) => r.prayer_id));

  // my active RSVPs (RLS self-select) → event_id → status
  const { data: myRegs } =
    tab === "schedule"
      ? await supabase
          .from("event_registrations")
          .select("event_id, status")
          .neq("status", "cancelled")
      : { data: [] as never[] };
  const rsvpByEvent = new Map(
    (myRegs ?? []).map((r) => [r.event_id, r.status]),
  );

  const unread = (notifications ?? []).filter((n) => !n.read_at).length;
  const yearTotal = (myGiving ?? []).reduce((s, d) => s + d.amount_cents, 0);

  // ---- schedule entries: events + my groups' next meetings ----
  const entries: ScheduleEntry[] = [];
  if (tab === "schedule") {
    for (const e of events ?? []) {
      const date = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Manila",
      }).format(new Date(e.starts_at));
      entries.push({
        date,
        sort: e.starts_at,
        title: e.title,
        detail: [formatDateTime(e.starts_at), e.location]
          .filter(Boolean)
          .join(" · "),
        kind: "event",
        href:
          e.visibility === "public" && slug
            ? `/c/${slug}/events/${e.id}`
            : undefined,
        eventId: e.id,
        registrationOpen: e.registration_open,
        rsvpStatus: rsvpByEvent.get(e.id),
      });
    }
    for (const gm of myGroups ?? []) {
      const g = gm.groups;
      if (!g?.meeting_day) continue;
      for (const date of nextOccurrences(g.meeting_day, today, 2)) {
        entries.push({
          date,
          sort: `${date}T${g.meeting_time ?? "23:59"}`,
          title: g.name,
          detail: [
            t.portal.groupMeeting,
            (t.groups.days as Record<string, string>)[g.meeting_day],
            g.meeting_time?.slice(0, 5),
            g.location,
          ]
            .filter(Boolean)
            .join(" · "),
          kind: "meeting",
        });
      }
    }
    entries.sort((a, b) => a.sort.localeCompare(b.sort));
  }
  const weekEnd = manilaDatePlusDays(7);
  const thisWeek = entries.filter((e) => e.date <= weekEnd);
  const later = entries.filter((e) => e.date > weekEnd);

  const tabHref = (key: Tab) =>
    key === "overview" ? "/me" : `/me?tab=${key}`;

  // ---- 1b Welcome Hero: greeting + next-up line + stat chips ----
  const hour = manilaHour();
  const greeting =
    hour < 12
      ? t.portal.greetingMorning
      : hour < 18
        ? t.portal.greetingAfternoon
        : t.portal.greetingEvening;
  const GreetIcon = hour < 12 ? Sunrise : hour < 18 ? Sun : Sunset;
  const nextAssignment = (myAssignments ?? [])[0];
  const nextEvent = (events ?? [])[0];
  const heroSub = nextAssignment
    ? t.portal.heroServing(
        [nextAssignment.teams?.name, nextAssignment.team_positions?.name]
          .filter(Boolean)
          .join(" — "),
        formatDate(`${nextAssignment.serve_on}T00:00:00+08:00`),
      )
    : nextEvent
      ? t.portal.heroNextEvent(nextEvent.title, formatDateTime(nextEvent.starts_at))
      : t.portal.heroIdle;
  const groupCount = (myGroups ?? []).length;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <section className="relative overflow-hidden rounded-[22px] bg-gradient-to-br from-[#004a94] via-[#0060c4] to-[#2a8fe6] p-5 text-white shadow-[0_8px_20px_-8px_rgba(0,74,148,.9)] sm:rounded-[24px] sm:p-7">
        <div
          aria-hidden
          className="absolute -right-10 -top-16 size-48 rounded-full bg-white/[.12]"
        />
        <div
          aria-hidden
          className="absolute -bottom-20 right-24 size-40 rounded-full bg-white/[.09]"
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="flex items-center gap-1.5 text-[13px] font-semibold opacity-90">
              <GreetIcon className="size-4" aria-hidden />
              {greeting} · {manilaWeekday()}
            </p>
            <h1 className="mt-1 text-[23px] font-extrabold tracking-[-.02em] sm:text-[28px]">
              {t.portal.welcomeHome(me?.first_name ?? "")}
            </h1>
            <p className="mt-1 text-sm opacity-90">{heroSub}</p>
          </div>
          <div className="flex gap-3">
            {[
              { value: String(groupCount), label: t.portal.statGroups(groupCount) },
              {
                value: `₱${Math.round(yearTotal / 100).toLocaleString("en-PH")}`,
                label: t.portal.statGiven(today.slice(2, 4)),
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="flex-1 rounded-[14px] bg-white/[.16] px-4 py-3 text-center backdrop-blur-sm sm:min-w-[84px] sm:flex-none"
              >
                <p className="text-xl font-extrabold">{stat.value}</p>
                <p className="text-[11.5px] opacity-90">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* tab navigation — underline style, horizontally scrollable on mobile */}
      <nav className="flex gap-6 overflow-x-auto whitespace-nowrap border-b border-border">
        {TABS.map((key) => (
          <Link
            key={key}
            href={tabHref(key)}
            className={`relative pb-3 text-sm transition-colors duration-150 ${
              tab === key
                ? "font-bold text-[#5b9bff] shadow-[inset_0_-2px_0_#5b9bff]"
                : "font-medium text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.portal.tabs[key]}
            {key === "notifications" && unread > 0 && (
              <span className="ml-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                {unread}
              </span>
            )}
          </Link>
        ))}
      </nav>

      {sp.message === "saved" && (
        <Alert>
          <AlertDescription>{t.portal.profileSaved}</AlertDescription>
        </Alert>
      )}
      {sp.message === "requested" && (
        <Alert>
          <AlertDescription>{t.portal.requestSent}</AlertDescription>
        </Alert>
      )}
      {sp.message === "prayed" && (
        <Alert>
          <AlertDescription>{t.portal.prayerPosted}</AlertDescription>
        </Alert>
      )}
      {sp.rsvp && sp.rsvp !== "error" && (
        <Alert>
          <AlertDescription>
            {sp.rsvp === "confirmed"
              ? t.portal.rsvpConfirmed
              : sp.rsvp === "waitlist"
                ? t.portal.rsvpWaitlist
                : t.portal.rsvpCancelled}
          </AlertDescription>
        </Alert>
      )}
      {sp.error && (
        <Alert variant="destructive">
          <AlertDescription>{t.auth.genericError}</AlertDescription>
        </Alert>
      )}

      {/* ---------------- overview ---------------- */}
      {tab === "overview" && (
        <>
          {(announcements ?? []).length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  {t.portal.tabs.announcements}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col gap-1">
                  {(announcements ?? []).slice(0, 3).map((a) => (
                    <li key={a.id} className="text-sm">
                      <Link
                        href="/me?tab=announcements"
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        {a.title}
                      </Link>
                      <span className="ml-2 text-xs text-muted-foreground">
                        {formatDate(a.published_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr] lg:items-start">
            <div className="flex flex-col gap-4">
            <Card>
              <CardHeader>
                <CardTitle>{t.portal.myProfile}</CardTitle>
                <CardDescription>{t.portal.profileHint}</CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  action={updateMyProfile.bind(null, personId)}
                  className="flex flex-col gap-3"
                >
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-2">
                      <Label htmlFor="nickname">{t.people.nickname}</Label>
                      <Input
                        id="nickname"
                        name="nickname"
                        defaultValue={me?.nickname ?? ""}
                      />
                    </div>
                    <div className="flex flex-col gap-2">
                      <Label htmlFor="birthdate">{t.people.birthdate}</Label>
                      <Input
                        id="birthdate"
                        name="birthdate"
                        type="date"
                        defaultValue={me?.birthdate ?? ""}
                      />
                    </div>
                    <div className="flex flex-col gap-2">
                      <Label htmlFor="email">{t.people.email}</Label>
                      <Input
                        id="email"
                        name="email"
                        type="email"
                        defaultValue={me?.email ?? ""}
                      />
                    </div>
                    <div className="flex flex-col gap-2">
                      <Label htmlFor="phone">{t.people.phone}</Label>
                      <Input
                        id="phone"
                        name="phone"
                        defaultValue={me?.phone ?? ""}
                      />
                    </div>
                  </div>
                  <label className="flex items-start gap-2.5 rounded-xl bg-background p-3.5 text-sm">
                    <input
                      type="checkbox"
                      name="directory_visible"
                      defaultChecked={me?.directory_visible ?? false}
                      className="mt-0.5 size-4 accent-primary"
                    />
                    <span>
                      <span className="font-semibold">
                        {t.portal.directoryOptIn}
                      </span>
                      <span className="block text-xs leading-relaxed text-muted-foreground">
                        {t.portal.directoryOptInHint}
                      </span>
                    </span>
                  </label>
                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      size="sm"
                      className="bg-gradient-to-r from-[#004a94] to-[#3b82f6] font-bold text-white shadow-[0_8px_20px_-8px_rgba(0,74,148,.9)] transition-colors duration-150 hover:brightness-110"
                    >
                      {t.portal.saveChanges}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            </div>

            <div className="flex flex-col gap-4">
            <Card>
              <CardHeader>
                <CardTitle>{t.portal.myGroups}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {(myGroups ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t.portal.noGroups}
                  </p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {(myGroups ?? []).map(
                      (gm) =>
                        gm.groups && (
                          <li
                            key={gm.groups.id}
                            className="flex items-center gap-3 rounded-xl bg-background p-3 text-sm"
                          >
                            <span
                              aria-hidden
                              className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[#12335c] text-[#5b9bff]"
                            >
                              <Music4 className="size-5" />
                            </span>
                            <span className="min-w-0">
                              <span className="font-bold">
                                {gm.groups.name}
                              </span>
                              {gm.role !== "member" && (
                                <Badge variant="outline" className="ml-2">
                                  {t.groups.roles[gm.role]}
                                </Badge>
                              )}
                              <span className="block text-[12.5px] text-muted-foreground">
                                {[
                                  gm.groups.meeting_day &&
                                    t.groups.days[gm.groups.meeting_day],
                                  gm.groups.meeting_time?.slice(0, 5),
                                  gm.groups.location,
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            </span>
                          </li>
                        ),
                    )}
                  </ul>
                )}
                <Button
                  variant="secondary"
                  className="w-full font-bold transition-colors duration-150"
                  render={<Link href="/me?tab=groups" />}
                >
                  <Search className="size-4" aria-hidden />
                  {t.portal.findGroup}
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t.portal.myServing}</CardTitle>
              </CardHeader>
              <CardContent>
                {(myAssignments ?? []).length === 0 ? (
                  <div className="flex items-center gap-3 rounded-xl border border-dashed border-input p-3">
                    <span
                      aria-hidden
                      className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#12335c] text-[#5b9bff]"
                    >
                      <CalendarHeart className="size-5" />
                    </span>
                    <span>
                      <span className="block text-[13px] font-semibold">
                        {t.portal.noServingTitle}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {t.portal.noServing}
                      </span>
                    </span>
                  </div>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {(myAssignments ?? []).map((a) => (
                      <li
                        key={a.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-sm"
                      >
                        <span>
                          <span className="font-medium">
                            {[a.teams?.name, a.team_positions?.name]
                              .filter(Boolean)
                              .join(" — ")}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {a.events?.title ? `${a.events.title} · ` : ""}
                            {a.serve_on}
                          </span>
                        </span>
                        {a.status === "pending" ? (
                          <span className="flex gap-1">
                            <form
                              action={async () => {
                                "use server";
                                await respondToMyAssignment(a.id, true);
                              }}
                            >
                              <Button type="submit" size="xs">
                                {t.portal.accept}
                              </Button>
                            </form>
                            <form
                              action={async () => {
                                "use server";
                                await respondToMyAssignment(a.id, false);
                              }}
                            >
                              <Button type="submit" variant="outline" size="xs">
                                {t.portal.decline}
                              </Button>
                            </form>
                          </span>
                        ) : (
                          <Badge
                            variant={
                              a.status === "accepted" ? "secondary" : "outline"
                            }
                          >
                            {t.volunteers.statuses[a.status]}
                          </Badge>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t.portal.myGiving}</CardTitle>
                <CardDescription>
                  {t.portal.givingYearTotal(
                    Number(today.slice(0, 4)),
                    peso(yearTotal),
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {(myGiving ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t.portal.noGiving}
                  </p>
                ) : (
                  <ul className="flex flex-col divide-y">
                    {(myGiving ?? []).slice(0, 10).map((d, i) => (
                      <li
                        key={i}
                        className="flex items-center justify-between py-1.5 text-sm"
                      >
                        <span className="text-muted-foreground">
                          {formatDateTime(d.given_at)} · {d.funds?.name}
                        </span>
                        <span className="font-medium">
                          {peso(d.amount_cents)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
            </div>
          </div>
        </>
      )}

      {/* ---------------- announcements ---------------- */}
      {tab === "announcements" &&
        ((announcements ?? []).length === 0 ? (
          <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
            {t.portal.noAnnouncements}
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {(announcements ?? []).map((a) => (
              <Card key={a.id}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">{a.title}</CardTitle>
                  <CardDescription>
                    {formatDateTime(a.published_at)}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-line text-sm">{a.body}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        ))}

      {/* ---------------- watch (sermon library + player) ---------------- */}
      {tab === "watch" && (
        <div className="flex flex-col gap-5">
          {keepWatching.length > 0 && (
            <div className="flex flex-col gap-2">
              <h2 className="text-sm font-bold">{t.portal.keepWatching}</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {keepWatching.map((s) => (
                  <Link
                    key={s.id}
                    href={`/me/watch/${s.id}`}
                    className="group flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-[#5b9bff]"
                  >
                    <span
                      aria-hidden
                      className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#004a94] to-[#2a8fe6] text-white"
                    >
                      <PlayCircle className="size-6" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold">
                        {s.title}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[s.series, s.speaker].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-bold">{t.portal.watchLibrary}</h2>
            {(sermons ?? []).length === 0 ? (
              <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
                {t.portal.noSermonsWatch}
              </p>
            ) : (
              <ul className="flex flex-col divide-y rounded-xl border">
                {(sermons ?? []).map((s) => (
                  <li key={s.id}>
                    <Link
                      href={`/me/watch/${s.id}`}
                      className="flex items-center gap-3 p-3 transition-colors hover:bg-muted"
                    >
                      <span
                        aria-hidden
                        className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#004a94] to-[#2a8fe6] text-white"
                      >
                        <PlayCircle className="size-6" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">
                          {s.title}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {[
                            s.series,
                            s.speaker,
                            formatDate(`${s.preached_on}T00:00:00+08:00`),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* ---------------- prayer wall ---------------- */}
      {tab === "prayer" && (
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{t.portal.prayerTitle}</CardTitle>
              <CardDescription>{t.portal.prayerHint}</CardDescription>
            </CardHeader>
            <CardContent>
              <form action={postPrayer} className="flex flex-col gap-3">
                <Textarea
                  name="body"
                  rows={3}
                  placeholder={t.portal.prayerPlaceholder}
                  required
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4 text-sm">
                    <NativeSelect
                      name="visibility"
                      defaultValue="church"
                      className="h-9"
                    >
                      <option value="church">{t.portal.prayerVisChurch}</option>
                      <option value="private">
                        {t.portal.prayerVisPrivate}
                      </option>
                    </NativeSelect>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        name="is_anonymous"
                        className="size-4 accent-primary"
                      />
                      {t.portal.prayerAnon}
                    </label>
                  </div>
                  <Button type="submit" size="sm">
                    {t.portal.postPrayer}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {(prayers ?? []).length === 0 ? (
            <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
              {t.portal.noPrayers}
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {(prayers ?? []).map((p) => {
                const mine = p.person_id === personId;
                const author =
                  p.is_anonymous && !mine
                    ? t.portal.anonymous
                    : `${p.people?.first_name ?? ""} ${p.people?.last_name ?? ""}`.trim() ||
                      t.portal.anonymous;
                const prayed = prayedSet.has(p.id);
                return (
                  <Card key={p.id}>
                    <CardContent className="flex flex-col gap-2 pt-4">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">{author}</span>
                        {p.status === "answered" && (
                          <Badge variant="secondary">
                            {t.portal.answeredBadge}
                          </Badge>
                        )}
                        {p.visibility === "private" && (
                          <Badge variant="outline">{t.portal.privateBadge}</Badge>
                        )}
                        <span className="ml-auto text-xs text-muted-foreground">
                          {formatDate(p.created_at)}
                        </span>
                      </div>
                      <p className="whitespace-pre-line text-sm">{p.body}</p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <form
                          action={async () => {
                            "use server";
                            await togglePray(p.id);
                          }}
                        >
                          <Button
                            type="submit"
                            size="xs"
                            variant={prayed ? "secondary" : "outline"}
                          >
                            {prayed
                              ? t.portal.prayingAction
                              : t.portal.prayAction}
                          </Button>
                        </form>
                        <span className="text-xs text-muted-foreground">
                          {t.portal.prayCount(p.pray_count)}
                        </span>
                        {mine && p.status !== "answered" && (
                          <form
                            className="ml-auto"
                            action={async () => {
                              "use server";
                              await setPrayerAnswered(p.id);
                            }}
                          >
                            <Button type="submit" size="xs" variant="ghost">
                              {t.portal.markAnswered}
                            </Button>
                          </form>
                        )}
                        {mine && (
                          <form
                            className={p.status === "answered" ? "ml-auto" : ""}
                            action={async () => {
                              "use server";
                              await deletePrayer(p.id);
                            }}
                          >
                            <Button type="submit" size="xs" variant="ghost">
                              {t.portal.removePrayer}
                            </Button>
                          </form>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ---------------- messages (member ↔ staff inbox) ---------------- */}
      {tab === "messages" && (
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                {t.portal.newMessageTitle}
              </CardTitle>
              <CardDescription>{t.portal.newMessageHint}</CardDescription>
            </CardHeader>
            <CardContent>
              <form action={startConversation} className="flex flex-col gap-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="flex flex-col gap-2 sm:col-span-2">
                    <Label htmlFor="subject">{t.portal.messageSubject}</Label>
                    <Input id="subject" name="subject" required />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="category">{t.portal.messageCategory}</Label>
                    <NativeSelect id="category" name="category" defaultValue="other">
                      {Object.entries(t.portal.messageCategories).map(
                        ([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ),
                      )}
                    </NativeSelect>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="body">{t.portal.messageBody}</Label>
                  <Textarea id="body" name="body" rows={4} required />
                </div>
                <div className="flex justify-end">
                  <Button type="submit" size="sm">
                    {t.portal.sendMessage}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                {t.portal.myConversations}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {(conversations ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t.portal.noConversations}
                </p>
              ) : (
                <ul className="flex flex-col divide-y">
                  {(conversations ?? []).map((c) => (
                    <li key={c.id} className="py-2 text-sm">
                      <Link
                        href={`/me/messages/${c.id}`}
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        {c.subject}
                      </Link>
                      <Badge
                        variant={c.status === "open" ? "secondary" : "outline"}
                        className="ml-2"
                      >
                        {c.status === "open"
                          ? t.portal.conversationOpen
                          : t.portal.conversationClosed}
                      </Badge>
                      <span className="block text-xs text-muted-foreground">
                        {t.portal.messageCategories[
                          c.category as keyof typeof t.portal.messageCategories
                        ] ?? c.category}{" "}
                        · {formatDateTime(c.last_message_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ---------------- groups & classes ---------------- */}
      {tab === "groups" && (
        <>
          <p className="text-sm text-muted-foreground">
            {t.portal.findGroupHint}
          </p>
          <GroupBrowser
            groups={(openGroups ?? []) as OpenGroup[]}
            joinAction={requestGroupJoin}
          />
        </>
      )}

      {/* ---------------- directory ---------------- */}
      {tab === "directory" && (
        <>
          <p className="text-sm text-muted-foreground">
            {t.portal.directoryHint}
          </p>
          <DirectorySearch people={(directory ?? []) as DirectoryPerson[]} />
        </>
      )}

      {/* ---------------- schedule ---------------- */}
      {tab === "schedule" &&
        (entries.length === 0 ? (
          <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
            {t.portal.noActivities}
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {[
              { label: t.portal.thisWeek, list: thisWeek },
              { label: t.portal.later, list: later },
            ].map(
              ({ label, list }) =>
                list.length > 0 && (
                  <Card key={label}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base">{label}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="flex flex-col gap-2">
                        {list.map((e, i) => (
                          <li key={i} className="flex items-start gap-3 text-sm">
                            <span className="w-20 shrink-0 pt-0.5 text-xs font-medium text-muted-foreground">
                              {formatDate(`${e.date}T00:00:00+08:00`)}
                            </span>
                            <span>
                              {e.href ? (
                                <Link
                                  href={e.href}
                                  className="font-medium underline-offset-4 hover:underline"
                                >
                                  {e.title}
                                </Link>
                              ) : (
                                <span className="font-medium">{e.title}</span>
                              )}
                              <Badge
                                variant={
                                  e.kind === "event" ? "secondary" : "outline"
                                }
                                className="ml-2"
                              >
                                {e.kind === "event"
                                  ? t.events.title
                                  : t.portal.groupMeeting}
                              </Badge>
                              <span className="block text-xs text-muted-foreground">
                                {e.detail}
                              </span>
                            </span>
                            {e.kind === "event" &&
                              e.eventId &&
                              (e.rsvpStatus ? (
                                <span className="ml-auto flex shrink-0 items-center gap-1.5">
                                  <Badge
                                    variant={
                                      e.rsvpStatus === "confirmed"
                                        ? "secondary"
                                        : "outline"
                                    }
                                  >
                                    {e.rsvpStatus === "confirmed"
                                      ? t.portal.registeredBadge
                                      : t.portal.waitlistBadge}
                                  </Badge>
                                  <form
                                    action={async () => {
                                      "use server";
                                      await cancelRsvp(e.eventId!);
                                    }}
                                  >
                                    <Button
                                      type="submit"
                                      variant="outline"
                                      size="xs"
                                    >
                                      {t.portal.cancelRsvp}
                                    </Button>
                                  </form>
                                </span>
                              ) : e.registrationOpen ? (
                                <form
                                  className="ml-auto shrink-0"
                                  action={async () => {
                                    "use server";
                                    await rsvpToEvent(e.eventId!);
                                  }}
                                >
                                  <Button type="submit" size="xs">
                                    {t.portal.rsvp}
                                  </Button>
                                </form>
                              ) : null)}
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                ),
            )}
          </div>
        ))}

      {/* ---------------- notifications ---------------- */}
      {tab === "notifications" && (
        <>
          {unread > 0 && (
            <form action={markAllNotificationsRead} className="self-end">
              <Button type="submit" variant="outline" size="sm">
                {t.portal.markAllRead}
              </Button>
            </form>
          )}
          {(notifications ?? []).length === 0 ? (
            <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
              {t.portal.noNotifications}
            </p>
          ) : (
            <ul className="flex flex-col divide-y rounded-lg border">
              {(notifications ?? []).map((n) => (
                <li key={n.id} className="flex items-start gap-3 p-3 text-sm">
                  <span
                    aria-hidden
                    className={`mt-1.5 size-2 shrink-0 rounded-full ${
                      n.read_at ? "bg-transparent" : "bg-primary"
                    }`}
                  />
                  <span className="min-w-0">
                    {n.href ? (
                      <Link
                        href={n.href}
                        className={`underline-offset-4 hover:underline ${n.read_at ? "" : "font-medium"}`}
                      >
                        {n.title}
                      </Link>
                    ) : (
                      <span className={n.read_at ? "" : "font-medium"}>
                        {n.title}
                      </span>
                    )}
                    {n.body && (
                      <span className="block text-xs text-muted-foreground">
                        {n.body}
                      </span>
                    )}
                    <span className="block text-xs text-muted-foreground">
                      {formatDateTime(n.created_at)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
