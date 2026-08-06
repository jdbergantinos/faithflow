import Link from "next/link";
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
import { NativeSelect } from "@/components/native-select";
import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { t } from "@/lib/i18n";
import {
  createCampaign,
  createRecurring,
  setRecurringStatus,
} from "../actions";

function peso(cents: number) {
  return `₱${(cents / 100).toLocaleString("en-PH", { minimumFractionDigits: 2 })}`;
}

export default async function CampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; tab?: string }>;
}) {
  const { supabase } = await requireRole("staff");
  const sp = await searchParams;

  const [{ data: campaigns }, { data: pledgeRows }, { data: donationRows }, { data: recurring }, { data: funds }, { data: people }] =
    await Promise.all([
      supabase
        .from("pledge_campaigns")
        .select("id, name, goal_cents, starts_on, ends_on, fund_id")
        .order("created_at", { ascending: false }),
      supabase.from("pledges").select("campaign_id, amount_cents"),
      supabase
        .from("donations")
        .select("fund_id, amount_cents, given_at")
        .eq("status", "succeeded"),
      supabase
        .from("recurring_gifts")
        .select("id, amount_cents, interval, status, people(first_name, last_name), funds(name)")
        .order("created_at", { ascending: false }),
      supabase.from("funds").select("id, name").eq("is_active", true).order("name"),
      supabase
        .from("people")
        .select("id, first_name, last_name")
        .is("archived_at", null)
        .order("last_name")
        .limit(500),
    ]);

  // pledged + raised totals per campaign
  const pledgedByCampaign = new Map<string, number>();
  for (const p of pledgeRows ?? []) {
    pledgedByCampaign.set(
      p.campaign_id,
      (pledgedByCampaign.get(p.campaign_id) ?? 0) + p.amount_cents,
    );
  }
  const raisedFor = (c: { fund_id: string | null; starts_on: string; ends_on: string }) => {
    if (!c.fund_id) return null;
    return (donationRows ?? [])
      .filter(
        (d) =>
          d.fund_id === c.fund_id &&
          d.given_at.slice(0, 10) >= c.starts_on &&
          d.given_at.slice(0, 10) <= c.ends_on,
      )
      .reduce((sum, d) => sum + d.amount_cents, 0);
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">{t.giving.campaignsTitle}</h1>
        <Button variant="outline" size="sm" render={<Link href="/giving" />}>
          {t.giving.title}
        </Button>
      </div>

      {sp.error && (
        <Alert variant="destructive">
          <AlertDescription>{t.auth.genericError}</AlertDescription>
        </Alert>
      )}

      {/* create campaign */}
      <Card>
        <CardHeader>
          <CardTitle>{t.giving.newCampaign}</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            action={createCampaign}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="name">{t.giving.campaignName}</Label>
              <Input id="name" name="name" required />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="goal_pesos">{t.giving.goal} (₱)</Label>
              <Input
                id="goal_pesos"
                name="goal_pesos"
                type="number"
                min={1}
                step="0.01"
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="fund_id">{t.giving.linkedFund}</Label>
              <NativeSelect id="fund_id" name="fund_id" defaultValue="">
                <option value="">{t.giving.noFund}</option>
                {(funds ?? []).map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="starts_on">{t.giving.startDate}</Label>
              <Input id="starts_on" name="starts_on" type="date" required />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ends_on">{t.giving.endDate}</Label>
              <Input id="ends_on" name="ends_on" type="date" required />
            </div>
            <div className="flex justify-end sm:col-span-2">
              <Button type="submit" size="sm">
                {t.giving.createCampaign}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* campaign list with progress */}
      {(campaigns ?? []).length === 0 ? (
        <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
          {t.giving.noCampaigns}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {(campaigns ?? []).map((c) => {
            const pledged = pledgedByCampaign.get(c.id) ?? 0;
            const raised = raisedFor(c);
            const shown = raised ?? pledged;
            const pct = Math.min(
              100,
              Math.round((shown / c.goal_cents) * 100),
            );
            return (
              <Card key={c.id}>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center justify-between gap-2 text-base">
                    <Link
                      href={`/giving/campaigns/${c.id}`}
                      className="underline-offset-4 hover:underline"
                    >
                      {c.name}
                    </Link>
                    <span className="text-xs font-normal text-muted-foreground">
                      {formatDate(`${c.starts_on}T00:00:00+08:00`)} –{" "}
                      {formatDate(`${c.ends_on}T00:00:00+08:00`)}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-2">
                  <div className="h-3 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#004a94] to-[#4cc9ff]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      <span className="font-semibold text-foreground">
                        {peso(shown)}
                      </span>{" "}
                      {raised !== null ? t.giving.raised : t.giving.pledged} ·{" "}
                      {t.giving.ofGoal(pct)}
                    </span>
                    <span>{peso(c.goal_cents)}</span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* recurring gifts */}
      <Card>
        <CardHeader>
          <CardTitle>{t.giving.recurring}</CardTitle>
          <CardDescription>{t.giving.recurringHint}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form
            action={createRecurring}
            className="grid grid-cols-1 gap-3 sm:grid-cols-4"
          >
            <NativeSelect name="person_id" defaultValue="" required>
              <option value="" disabled>
                {t.nav.people}
              </option>
              {(people ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.last_name}, {p.first_name}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect name="fund_id" defaultValue="" required>
              <option value="" disabled>
                {t.giving.fund}
              </option>
              {(funds ?? []).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </NativeSelect>
            <Input
              name="amount_pesos"
              type="number"
              min={1}
              step="0.01"
              placeholder="₱"
              required
            />
            <div className="flex gap-2">
              <NativeSelect name="interval" defaultValue="monthly" className="flex-1">
                <option value="monthly">{t.giving.monthly}</option>
                <option value="weekly">{t.giving.weekly}</option>
              </NativeSelect>
              <Button type="submit" size="sm">
                +
              </Button>
            </div>
          </form>

          {(recurring ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t.giving.noRecurring}
            </p>
          ) : (
            <ul className="flex flex-col divide-y">
              {(recurring ?? []).map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                >
                  <span>
                    <span className="font-medium">
                      {r.people?.first_name} {r.people?.last_name}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {peso(r.amount_cents)} ·{" "}
                      {r.interval === "weekly"
                        ? t.giving.weekly
                        : t.giving.monthly}{" "}
                      · {r.funds?.name}
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Badge
                      variant={r.status === "active" ? "secondary" : "outline"}
                    >
                      {t.giving.recurringStatuses[r.status]}
                    </Badge>
                    {r.status !== "cancelled" && (
                      <>
                        <form
                          action={async () => {
                            "use server";
                            await setRecurringStatus(
                              r.id,
                              r.status === "active" ? "paused" : "active",
                            );
                          }}
                        >
                          <Button type="submit" variant="outline" size="xs">
                            {r.status === "active"
                              ? t.giving.pause
                              : t.giving.resume}
                          </Button>
                        </form>
                        <form
                          action={async () => {
                            "use server";
                            await setRecurringStatus(r.id, "cancelled");
                          }}
                        >
                          <Button type="submit" variant="ghost" size="xs">
                            {t.giving.cancel}
                          </Button>
                        </form>
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
