import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/native-select";
import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { t } from "@/lib/i18n";
import { addPledge, deleteCampaign, removePledge } from "../../actions";

function peso(cents: number) {
  return `₱${(cents / 100).toLocaleString("en-PH", { minimumFractionDigits: 2 })}`;
}

export default async function CampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { supabase } = await requireRole("staff");
  const { id } = await params;

  const { data: campaign } = await supabase
    .from("pledge_campaigns")
    .select("id, name, goal_cents, starts_on, ends_on, fund_id, funds(name)")
    .eq("id", id)
    .maybeSingle();
  if (!campaign) notFound();

  const [{ data: pledges }, { data: donationRows }, { data: people }] =
    await Promise.all([
      supabase
        .from("pledges")
        .select("id, amount_cents, people(id, first_name, last_name)")
        .eq("campaign_id", id)
        .order("amount_cents", { ascending: false }),
      campaign.fund_id
        ? supabase
            .from("donations")
            .select("amount_cents, given_at")
            .eq("status", "succeeded")
            .eq("fund_id", campaign.fund_id)
        : Promise.resolve({ data: [] as { amount_cents: number; given_at: string }[] }),
      supabase
        .from("people")
        .select("id, first_name, last_name")
        .is("archived_at", null)
        .order("last_name")
        .limit(500),
    ]);

  const pledgedTotal = (pledges ?? []).reduce((s, p) => s + p.amount_cents, 0);
  const raised = campaign.fund_id
    ? (donationRows ?? [])
        .filter(
          (d) =>
            d.given_at.slice(0, 10) >= campaign.starts_on &&
            d.given_at.slice(0, 10) <= campaign.ends_on,
        )
        .reduce((s, d) => s + d.amount_cents, 0)
    : null;
  const shown = raised ?? pledgedTotal;
  const pct = Math.min(100, Math.round((shown / campaign.goal_cents) * 100));
  const addPledgeTo = addPledge.bind(null, campaign.id);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <Link
        href="/giving/campaigns"
        className="text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        ← {t.giving.campaignsTitle}
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">{campaign.name}</h1>
        <form
          action={async () => {
            "use server";
            await deleteCampaign(campaign.id);
          }}
        >
          <Button type="submit" variant="outline" size="sm">
            {t.giving.deleteCampaign}
          </Button>
        </form>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-2 pt-5">
          <div className="flex items-end justify-between">
            <span className="text-2xl font-bold">{peso(shown)}</span>
            <span className="text-sm text-muted-foreground">
              {t.giving.ofGoal(pct)} · {peso(campaign.goal_cents)}
            </span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#004a94] to-[#4cc9ff]"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {raised !== null
              ? `${t.giving.raised} · ${campaign.funds?.name}`
              : t.giving.pledged}{" "}
            · {formatDate(`${campaign.starts_on}T00:00:00+08:00`)} –{" "}
            {formatDate(`${campaign.ends_on}T00:00:00+08:00`)}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            {t.giving.pledges} · {peso(pledgedTotal)}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form
            action={addPledgeTo}
            className="flex flex-wrap items-end gap-2"
          >
            <NativeSelect
              name="person_id"
              defaultValue=""
              className="min-w-44 flex-1"
              required
            >
              <option value="" disabled>
                {t.nav.people}
              </option>
              {(people ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.last_name}, {p.first_name}
                </option>
              ))}
            </NativeSelect>
            <Input
              name="amount_pesos"
              type="number"
              min={1}
              step="0.01"
              placeholder={t.giving.pledgeAmount}
              className="w-32"
              required
            />
            <Button type="submit" size="sm">
              {t.giving.addPledge}
            </Button>
          </form>

          {(pledges ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t.giving.noPledges}
            </p>
          ) : (
            <ul className="flex flex-col divide-y">
              {(pledges ?? []).map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-2 py-2 text-sm"
                >
                  <Link
                    href={`/people/${p.people?.id}`}
                    className="underline-offset-4 hover:underline"
                  >
                    {p.people?.first_name} {p.people?.last_name}
                  </Link>
                  <span className="flex items-center gap-3">
                    <span className="font-medium">{peso(p.amount_cents)}</span>
                    <form
                      action={async () => {
                        "use server";
                        await removePledge(campaign.id, p.id);
                      }}
                    >
                      <Button type="submit" variant="ghost" size="xs">
                        ✕
                      </Button>
                    </form>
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
