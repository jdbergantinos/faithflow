import type { Metadata } from "next";
import { notFound } from "next/navigation";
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
import { NativeSelect } from "@/components/native-select";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/lib/i18n";
import { submitDonation } from "./actions";

export const metadata: Metadata = { title: "Give" };

export default async function PublicGivePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ submitted?: string; error?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;

  const supabase = await createClient();
  const [{ data: church }, { data: funds }] = await Promise.all([
    supabase.rpc("get_public_church", { p_slug: slug }),
    supabase.rpc("get_public_funds", { p_slug: slug }),
  ]);
  const churchInfo = church?.[0];
  if (!churchInfo) notFound();

  const give = submitDonation.bind(null, slug);

  return (
    <div className="flex min-h-svh flex-col bg-muted/40">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6 pt-12">
        <div className="text-center">
          <h1 className="text-2xl font-semibold tracking-tight">
            {t.giving.giveTitle(churchInfo.name)}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t.giving.giveSubtitle}
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t.giving.give}</CardTitle>
            <CardDescription>{churchInfo.name}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {sp.submitted && (
              <Alert>
                <AlertDescription>{t.giving.submitted}</AlertDescription>
              </Alert>
            )}
            {sp.error && (
              <Alert variant="destructive">
                <AlertDescription>
                  {sp.error === "proof"
                    ? t.giving.proofHint
                    : sp.error === "rate"
                      ? t.auth.tooManyRequests
                      : t.auth.genericError}
                </AlertDescription>
              </Alert>
            )}

            {!sp.submitted && (
              <form action={give} className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="fund_id">{t.giving.fund}</Label>
                  <NativeSelect id="fund_id" name="fund_id" required>
                    {(funds ?? []).map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="amount_pesos">{t.giving.amount}</Label>
                    <Input
                      id="amount_pesos"
                      name="amount_pesos"
                      type="number"
                      min={1}
                      step="0.01"
                      required
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="method">{t.giving.method}</Label>
                    <NativeSelect id="method" name="method" defaultValue="gcash">
                      <option value="gcash">{t.giving.methods.gcash}</option>
                      <option value="maya">{t.giving.methods.maya}</option>
                      <option value="bank">{t.giving.methods.bank}</option>
                    </NativeSelect>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="donor_name">{t.giving.donorName}</Label>
                  <Input id="donor_name" name="donor_name" required minLength={2} />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="donor_contact">{t.giving.donorContact}</Label>
                  <Input id="donor_contact" name="donor_contact" />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="proof">{t.giving.proof}</Label>
                  <Input
                    id="proof"
                    name="proof"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    required
                  />
                  <p className="text-xs text-muted-foreground">
                    {t.giving.proofHint}
                  </p>
                </div>
                <Button type="submit">{t.giving.submit}</Button>
              </form>
            )}
          </CardContent>
        </Card>
      </main>
      <footer className="p-4 text-center text-xs text-muted-foreground">
        {t.publicPage.poweredBy}
      </footer>
    </div>
  );
}
