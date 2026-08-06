import Link from "next/link";
import { redirect } from "next/navigation";
import { roleAtLeast } from "@faithflow/core";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireChurch } from "@/lib/auth";
import { t } from "@/lib/i18n";

function peso(cents: number) {
  return `₱${(cents / 100).toLocaleString("en-PH", { minimumFractionDigits: 2 })}`;
}

/** Compact peso for KPI cards: ₱214k, ₱1.2M. */
function pesoShort(cents: number) {
  const p = cents / 100;
  if (p >= 1_000_000) return `₱${(p / 1_000_000).toFixed(1)}M`;
  if (p >= 1_000) return `₱${Math.round(p / 1_000)}k`;
  return `₱${Math.round(p)}`;
}

/** Week-over-week / month-over-month delta chip; positive is lime. */
function Delta({ pct, label }: { pct: number | null; label: string }) {
  if (pct === null) return null;
  const up = pct >= 0;
  return (
    <p className="mt-1 text-[11px]">
      <span className={up ? "text-[#b8ff4c]" : "text-destructive"}>
        {up ? "▲" : "▼"} {Math.abs(pct)}%
      </span>{" "}
      <span className="text-muted-foreground">{label}</span>
    </p>
  );
}

/** Single-series horizontal bars (funnel). */
function Bars({
  data,
  format,
}: {
  data: { label: string; value: number }[];
  format?: (v: number) => string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="flex flex-col gap-2">
      {data.map((d) => (
        <li key={d.label} className="flex items-center gap-2">
          <span className="w-24 shrink-0 text-xs text-muted-foreground">
            {d.label}
          </span>
          <div className="h-4 flex-1 overflow-hidden rounded bg-muted">
            <div
              className="h-full rounded bg-primary/70"
              style={{ width: `${(d.value / max) * 100}%` }}
            />
          </div>
          <span className="w-20 text-right text-xs">
            {format ? format(d.value) : d.value}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Afterglow grouped bar chart: attendance (sky) + giving (lime) per week,
 *  each series scaled to its own max so both trends read; current week at
 *  full opacity, prior weeks dimmed. */
function GroupedBars({
  weeks,
}: {
  weeks: {
    label: string;
    attendance: number;
    giving: number;
    current: boolean;
  }[];
}) {
  const maxA = Math.max(1, ...weeks.map((w) => w.attendance));
  const maxG = Math.max(1, ...weeks.map((w) => w.giving));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-[#4cc9ff]" />
          {t.dashboard.attendanceSeries}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-[#b8ff4c]" />
          {t.dashboard.givingSeries}
        </span>
      </div>
      <div className="flex h-44 items-end gap-2 overflow-x-auto">
        {weeks.map((w) => (
          <div
            key={w.label}
            className="flex min-w-9 flex-1 flex-col items-center gap-1.5"
          >
            <div className="flex h-full w-full items-end justify-center gap-1">
              <div
                title={`${t.dashboard.attendanceSeries}: ${w.attendance}`}
                className={`w-2.5 rounded-t bg-[#4cc9ff] transition-opacity ${
                  w.current ? "opacity-100" : "opacity-55"
                }`}
                style={{ height: `${(w.attendance / maxA) * 100}%` }}
              />
              <div
                title={`${t.dashboard.givingSeries}: ${peso(w.giving)}`}
                className={`w-2.5 rounded-t bg-[#b8ff4c] transition-opacity ${
                  w.current ? "opacity-100" : "opacity-55"
                }`}
                style={{ height: `${(w.giving / maxG) * 100}%` }}
              />
            </div>
            <span
              className={`text-[10px] ${
                w.current
                  ? "font-bold text-[#4cc9ff]"
                  : "text-muted-foreground"
              }`}
            >
              {w.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default async function DashboardPage() {
  const { supabase, churchId, role } = await requireChurch();
  // The admin dashboard queries return nothing under member RLS anyway —
  // send non-staff to their portal.
  if (!roleAtLeast(role, "staff")) redirect("/me");

  const now = new Date();
  const eightWeeksAgo = new Date(now.getTime() - 8 * 7 * 86400_000);
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400_000);

  const [
    { data: church },
    { count: peopleCount },
    { count: newThisMonth },
    { count: activeGroups },
    { count: openTasks },
    { data: attendanceRows },
    { data: donationRows },
    { data: pathway },
    { data: progress },
    { data: groups },
    { data: pendingDonations, count: pendingDonationCount },
    { data: pendingRequests, count: pendingRequestCount },
  ] = await Promise.all([
    supabase.from("churches").select("name, plan").eq("id", churchId).single(),
    supabase
      .from("people")
      .select("id", { count: "exact", head: true })
      .is("archived_at", null),
    supabase
      .from("people")
      .select("id", { count: "exact", head: true })
      .is("archived_at", null)
      .gte("created_at", startOfMonth.toISOString()),
    supabase
      .from("groups")
      .select("id", { count: "exact", head: true })
      .is("archived_at", null),
    supabase
      .from("follow_up_tasks")
      .select("id", { count: "exact", head: true })
      .eq("status", "open"),
    supabase
      .from("attendance")
      .select("attended_at")
      .gte("attended_at", eightWeeksAgo.toISOString())
      .limit(10000),
    supabase
      .from("donations")
      .select("given_at, amount_cents")
      .eq("status", "succeeded")
      .gte("given_at", sixMonthsAgo.toISOString())
      .limit(10000),
    supabase
      .from("pathways")
      .select("id, pathway_stages(id, name, sort_order)")
      .eq("is_default", true)
      .maybeSingle(),
    supabase
      .from("person_pathway_progress")
      .select("pathway_id, current_stage_id"),
    supabase
      .from("groups")
      .select("id, name, group_members(count), group_meetings(id, held_at)")
      .is("archived_at", null)
      .limit(20),
    supabase
      .from("donations")
      .select("id, donor_name, amount_cents", { count: "exact" })
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("group_join_requests")
      .select("id, group_id, people(first_name, last_name), groups(name)", {
        count: "exact",
      })
      .eq("status", "pending")
      .order("created_at")
      .limit(5),
  ]);

  const sundayOf = (d: Date) => {
    const s = new Date(d);
    s.setDate(s.getDate() - ((s.getDay() + 7) % 7));
    return s.toISOString().slice(0, 10);
  };

  // 8 weekly buckets (Sunday-keyed) for attendance AND giving
  const weekKeys: string[] = [];
  for (let i = 7; i >= 0; i--) {
    weekKeys.push(sundayOf(new Date(now.getTime() - i * 7 * 86400_000)));
  }
  const attnByWeek = new Map(weekKeys.map((k) => [k, 0]));
  for (const row of attendanceRows ?? []) {
    const key = sundayOf(new Date(row.attended_at));
    if (attnByWeek.has(key)) attnByWeek.set(key, attnByWeek.get(key)! + 1);
  }
  const givingByWeek = new Map(weekKeys.map((k) => [k, 0]));
  for (const row of donationRows ?? []) {
    const key = sundayOf(new Date(row.given_at));
    if (givingByWeek.has(key)) {
      givingByWeek.set(key, givingByWeek.get(key)! + row.amount_cents);
    }
  }
  const chartWeeks = weekKeys.map((k, i) => ({
    label: k.slice(5),
    attendance: attnByWeek.get(k)!,
    giving: givingByWeek.get(k)!,
    current: i === weekKeys.length - 1,
  }));

  // KPI: weekend attendance (this week) + week-over-week delta
  const attnCurrent = attnByWeek.get(weekKeys.at(-1)!)!;
  const attnPrev = attnByWeek.get(weekKeys.at(-2)!)!;
  const attnDelta =
    attnPrev > 0 ? Math.round(((attnCurrent - attnPrev) / attnPrev) * 100) : null;

  // giving by month (KPI: this month + month-over-month delta)
  const monthBuckets = new Map<string, number>();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    monthBuckets.set(d.toISOString().slice(0, 7), 0);
  }
  const thisMonthKey = now.toISOString().slice(0, 7);
  for (const row of donationRows ?? []) {
    const key = row.given_at.slice(0, 7);
    if (monthBuckets.has(key)) {
      monthBuckets.set(key, monthBuckets.get(key)! + row.amount_cents);
    }
  }
  const monthTotal = monthBuckets.get(thisMonthKey) ?? 0;
  const monthValues = [...monthBuckets.values()];
  const prevMonthTotal = monthValues.at(-2) ?? 0;
  const givingDelta =
    prevMonthTotal > 0
      ? Math.round(((monthTotal - prevMonthTotal) / prevMonthTotal) * 100)
      : null;

  // discipleship funnel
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
  const funnel = stages.map((s) => ({
    label: s.name,
    value: stageCounts.get(s.id) ?? 0,
  }));

  // group health: meetings held in the last 30 days
  const groupHealth = (groups ?? [])
    .map((g) => ({
      id: g.id,
      name: g.name,
      members: g.group_members?.[0]?.count ?? 0,
      recentMeetings: (g.group_meetings ?? []).filter(
        (m) => m.held_at >= thirtyDaysAgo.toISOString(),
      ).length,
    }))
    .sort((a, b) => b.members - a.members);

  const approvalTotal =
    (pendingDonationCount ?? 0) + (pendingRequestCount ?? 0);

  const kpis = [
    {
      value: String(attnCurrent),
      label: t.dashboard.weekendAttendance,
      delta: <Delta pct={attnDelta} label={t.dashboard.vsLastWeek} />,
    },
    {
      value: pesoShort(monthTotal),
      label: `${t.dashboard.giving} · ${t.dashboard.thisMonth}`,
      delta: <Delta pct={givingDelta} label={t.dashboard.vsLastMonth} />,
    },
    {
      value: String(activeGroups ?? 0),
      label: t.dashboard.activeGroups,
      delta: null,
    },
    {
      value: String(newThisMonth ?? 0),
      label: t.dashboard.newThisMonth,
      delta: null,
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <h1 className="flex items-center gap-2 text-xl font-semibold">
        {church?.name}
        <Badge variant="secondary" className="capitalize">
          {church?.plan}
        </Badge>
      </h1>

      {/* KPI row — 2×2 on mobile, 4-across on desktop (Afterglow #3a) */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label}>
            <CardContent className="pt-4">
              <p className="text-3xl font-bold tracking-tight">{k.value}</p>
              <p className="text-xs text-muted-foreground">{k.label}</p>
              {k.delta}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* combined attendance + giving chart */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>{t.dashboard.attendanceGiving}</CardTitle>
          <span className="text-xs text-muted-foreground">
            {t.dashboard.last8Weeks}
          </span>
        </CardHeader>
        <CardContent>
          <GroupedBars weeks={chartWeeks} />
        </CardContent>
      </Card>

      {/* Needs approval — pending proof donations + group join requests */}
      <Card>
        <CardHeader className="flex-row items-center gap-2">
          <CardTitle>{t.dashboard.needsApproval}</CardTitle>
          {approvalTotal > 0 && <Badge>{approvalTotal}</Badge>}
        </CardHeader>
        <CardContent>
          {approvalTotal === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t.dashboard.allClear}
            </p>
          ) : (
            <ul className="flex flex-col divide-y">
              {(pendingDonations ?? []).map((d) => (
                <li
                  key={d.id}
                  className="flex items-center justify-between gap-2 py-2 text-sm"
                >
                  <span>
                    <span className="font-medium">{d.donor_name ?? "—"}</span>
                    <span className="block text-xs text-muted-foreground">
                      {t.dashboard.pendingDonation} · {peso(d.amount_cents)}
                    </span>
                  </span>
                  <Button
                    variant="outline"
                    size="xs"
                    render={<Link href="/giving" />}
                  >
                    {t.dashboard.verify}
                  </Button>
                </li>
              ))}
              {(pendingRequests ?? []).map((r) => (
                <li
                  key={r.id}
                  className="flex items-center justify-between gap-2 py-2 text-sm"
                >
                  <span>
                    <span className="font-medium">
                      {r.people?.first_name} {r.people?.last_name}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {t.dashboard.pendingJoinRequest(r.groups?.name ?? "")}
                    </span>
                  </span>
                  <Button
                    variant="outline"
                    size="xs"
                    render={<Link href={`/groups/${r.group_id}`} />}
                  >
                    {t.dashboard.review}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t.discipleship.funnel}</CardTitle>
          </CardHeader>
          <CardContent>
            {funnel.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t.discipleship.funnelEmpty}
              </p>
            ) : (
              <Bars data={funnel} />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Group health · meetings last 30 days</CardTitle>
          </CardHeader>
          <CardContent>
            {groupHealth.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t.groups.empty}</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {groupHealth.map((g) => (
                  <li
                    key={g.id}
                    className="flex items-center justify-between text-sm"
                  >
                    <Link
                      href={`/groups/${g.id}`}
                      className="underline-offset-4 hover:underline"
                    >
                      {g.name}
                    </Link>
                    <span className="flex items-center gap-2 text-xs text-muted-foreground">
                      {t.groups.memberCount(g.members)}
                      <Badge
                        variant={g.recentMeetings > 0 ? "secondary" : "outline"}
                      >
                        {g.recentMeetings} meetings
                      </Badge>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="flex items-center justify-between pt-4 text-sm">
            <span className="text-muted-foreground">{t.nav.people}</span>
            <span className="font-semibold">{peopleCount ?? 0}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between pt-4 text-sm">
            <Link
              href="/tasks"
              className="text-muted-foreground underline-offset-4 hover:underline"
            >
              {t.tasks.title}
            </Link>
            <span className="font-semibold">{openTasks ?? 0}</span>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
