import { notFound } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { requireUser } from "@/lib/auth";
import { isPlatformOwner } from "@/lib/platform";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate } from "@/lib/dates";
import { t } from "@/lib/i18n";

function peso(cents: number) {
  return `₱${(cents / 100).toLocaleString("en-PH", { minimumFractionDigits: 2 })}`;
}

// Platform-owner analytics (spec §7 Phase 4): MRR, churches, activation
// funnel. Gated by PLATFORM_OWNER_EMAILS (comma-separated); 404s for
// everyone else — church users never see this exists.
export default async function PlatformPage() {
  const { user } = await requireUser();
  if (!isPlatformOwner(user.email)) notFound();

  const admin = createAdminClient();
  const [{ data: churches }, { data: subscriptions }] = await Promise.all([
    admin
      .from("churches")
      .select("id, name, slug, plan, created_at, people(count), events(count), donations(count)")
      .order("created_at", { ascending: false }),
    admin
      .from("subscriptions")
      .select("amount_cents, status")
      .eq("status", "active"),
  ]);

  const all = churches ?? [];
  const mrr = (subscriptions ?? []).reduce((s, x) => s + x.amount_cents, 0);
  const planMix = new Map<string, number>();
  for (const c of all) planMix.set(c.plan, (planMix.get(c.plan) ?? 0) + 1);

  const with10People = all.filter((c) => (c.people?.[0]?.count ?? 0) >= 10);
  const withEvent = all.filter((c) => (c.events?.[0]?.count ?? 0) > 0);
  const withGiving = all.filter((c) => (c.donations?.[0]?.count ?? 0) > 0);

  const funnel = [
    { label: t.platform.signedUp, value: all.length },
    { label: t.platform.added10People, value: with10People.length },
    { label: t.platform.createdEvent, value: withEvent.length },
    { label: t.platform.recordedGiving, value: withGiving.length },
  ];
  const max = Math.max(1, all.length);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <h1 className="text-xl font-semibold">{t.platform.title}</h1>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-4">
            <p className="text-2xl font-semibold">{all.length}</p>
            <p className="text-xs text-muted-foreground">
              {t.platform.churches}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-2xl font-semibold">{peso(mrr)}</p>
            <p className="text-xs text-muted-foreground">{t.platform.mrr}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="flex flex-wrap gap-1 pt-1">
              {[...planMix.entries()].map(([plan, count]) => (
                <Badge key={plan} variant="secondary" className="capitalize">
                  {plan}: {count}
                </Badge>
              ))}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t.platform.plans}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t.platform.activation}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-2">
            {funnel.map((f) => (
              <li key={f.label} className="flex items-center gap-2">
                <span className="w-36 shrink-0 text-xs text-muted-foreground">
                  {f.label}
                </span>
                <div className="h-4 flex-1 overflow-hidden rounded bg-muted">
                  <div
                    className="h-full rounded bg-primary/70"
                    style={{ width: `${(f.value / max) * 100}%` }}
                  />
                </div>
                <span className="w-10 text-right text-xs">{f.value}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.platform.recentChurches}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col divide-y">
            {all.slice(0, 25).map((c) => (
              <li
                key={c.id}
                className="flex items-center justify-between py-2 text-sm"
              >
                <span>
                  <span className="font-medium">{c.name}</span>
                  <span className="ml-2 text-xs text-muted-foreground">
                    /c/{c.slug} · {formatDate(c.created_at)}
                  </span>
                </span>
                <span className="flex items-center gap-2 text-xs text-muted-foreground">
                  {c.people?.[0]?.count ?? 0} people
                  <Badge variant="outline" className="capitalize">
                    {c.plan}
                  </Badge>
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
