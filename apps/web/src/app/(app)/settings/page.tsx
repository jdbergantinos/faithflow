import { PLAN_LIMITS, type Plan } from "@faithflow/core";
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
import { requireRole } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { updateSettings } from "./actions";

// Admin-only (owner/admin). Staff and below are redirected to the dashboard.
export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string; error?: string }>;
}) {
  const { supabase, churchId } = await requireRole("admin");
  const sp = await searchParams;

  const [{ data: church }, { count: peopleCount }] = await Promise.all([
    supabase
      .from("churches")
      .select("name, slug, address, city, province, plan, settings")
      .eq("id", churchId)
      .single(),
    supabase
      .from("people")
      .select("id", { count: "exact", head: true })
      .is("archived_at", null),
  ]);

  const plan = (church?.plan ?? "free") as Plan;
  const cap = PLAN_LIMITS[plan].people;
  const publicSettings = ((church?.settings as Record<string, unknown>)
    ?.public ?? {}) as { livestream_url?: string | null };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <h1 className="text-xl font-semibold">{t.settings.title}</h1>

      {sp.message === "saved" && (
        <Alert>
          <AlertDescription>{t.settings.saved}</AlertDescription>
        </Alert>
      )}
      {sp.error && (
        <Alert variant="destructive">
          <AlertDescription>{t.auth.genericError}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t.settings.churchProfile}</CardTitle>
          <CardDescription>/c/{church?.slug}</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={updateSettings} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="name">{t.settings.name}</Label>
              <Input id="name" name="name" defaultValue={church?.name ?? ""} required />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="address">{t.settings.address}</Label>
              <Input
                id="address"
                name="address"
                defaultValue={church?.address ?? ""}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="city">{t.settings.city}</Label>
                <Input id="city" name="city" defaultValue={church?.city ?? ""} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="province">{t.settings.province}</Label>
                <Input
                  id="province"
                  name="province"
                  defaultValue={church?.province ?? ""}
                />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="livestream_url">{t.settings.livestreamUrl}</Label>
              <Input
                id="livestream_url"
                name="livestream_url"
                type="url"
                placeholder="https://www.youtube.com/@yourchurch/live"
                defaultValue={publicSettings.livestream_url ?? ""}
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit">{t.settings.save}</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {t.billing.plan}
            <Badge variant="secondary" className="capitalize">
              {plan} · {t.billing.prices[plan]}
            </Badge>
          </CardTitle>
          <CardDescription>
            {cap === null
              ? t.billing.unlimitedPeople
              : t.billing.planLimit(peopleCount ?? 0, cap)}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {t.billing.upgradeHint}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
