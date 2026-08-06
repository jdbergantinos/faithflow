import { redirect } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getActiveChurch, requireUser } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { createChurch } from "./actions";

const errors: Record<string, string> = {
  "slug-taken": t.onboarding.slugTaken,
  invalid: t.auth.genericError,
  generic: t.auth.genericError,
};

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; new?: string }>;
}) {
  await requireUser();
  const params = await searchParams;

  // Already set up? Straight to the dashboard — unless deliberately
  // creating an additional church (?new=1 from the switcher).
  const active = await getActiveChurch();
  if (active && !params.new) redirect("/dashboard");

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted/40 p-6">
      <div className="flex flex-col items-center gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {t.common.appName}
        </h1>
      </div>
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{t.onboarding.title}</CardTitle>
          <CardDescription>{t.onboarding.subtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          {params.error && errors[params.error] && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{errors[params.error]}</AlertDescription>
            </Alert>
          )}
          <form action={createChurch} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="name">{t.onboarding.churchName}</Label>
              <Input
                id="name"
                name="name"
                placeholder={t.onboarding.churchNamePlaceholder}
                minLength={2}
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="slug">{t.onboarding.slug}</Label>
              <Input
                id="slug"
                name="slug"
                placeholder="grace-fellowship-olongapo"
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
              />
              <p className="text-xs text-muted-foreground">
                {t.onboarding.slugHint}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="city">{t.onboarding.city}</Label>
                <Input id="city" name="city" placeholder="Olongapo" />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="province">{t.onboarding.province}</Label>
                <Input id="province" name="province" placeholder="Zambales" />
              </div>
            </div>
            <Button type="submit" className="w-full">
              {t.onboarding.create}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
