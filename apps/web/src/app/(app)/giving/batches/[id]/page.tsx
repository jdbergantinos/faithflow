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
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/native-select";
import { requireRole } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { addBatchDonation } from "../../actions";

function peso(cents: number) {
  return `₱${(cents / 100).toLocaleString("en-PH", { minimumFractionDigits: 2 })}`;
}

export default async function BatchPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { supabase } = await requireRole("staff");
  const { id } = await params;
  const sp = await searchParams;

  const [{ data: batch }, { data: funds }, { data: people }] =
    await Promise.all([
      supabase
        .from("donation_batches")
        .select(
          "id, name, batch_date, total_cents, donations(id, amount_cents, method, people(first_name, last_name), funds(name))",
        )
        .eq("id", id)
        .maybeSingle(),
      supabase.from("funds").select("id, name, is_default").eq("is_active", true).order("name"),
      supabase
        .from("people")
        .select("id, first_name, last_name")
        .is("archived_at", null)
        .order("last_name")
        .limit(500),
    ]);

  if (!batch) notFound();

  const add = addBatchDonation.bind(null, batch.id);
  const defaultFund = (funds ?? []).find((f) => f.is_default) ?? funds?.[0];

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon-sm"
          render={<Link href="/giving/batches" />}
        >
          <ArrowLeft />
        </Button>
        <h1 className="text-xl font-semibold">
          {batch.name}{" "}
          <span className="text-sm font-normal text-muted-foreground">
            {batch.batch_date} · {t.giving.batchTotal(peso(batch.total_cents))}
          </span>
        </h1>
      </div>

      {sp.error && (
        <Alert variant="destructive">
          <AlertDescription>{t.auth.genericError}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t.giving.addToBatch}</CardTitle>
          <CardDescription>
            Cash and check gifts counted after the service.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            action={add}
            className="grid grid-cols-2 items-end gap-2 md:grid-cols-5"
          >
            <NativeSelect name="person_id" className="col-span-2">
              <option value="">{t.giving.anonymous}</option>
              {(people ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.last_name}, {p.first_name}
                </option>
              ))}
            </NativeSelect>
            <Input
              name="amount_pesos"
              type="number"
              min={0.01}
              step="0.01"
              placeholder="₱"
              required
            />
            <NativeSelect name="method" defaultValue="cash">
              <option value="cash">{t.giving.methods.cash}</option>
              <option value="check">{t.giving.methods.check}</option>
              <option value="gcash">{t.giving.methods.gcash}</option>
              <option value="bank">{t.giving.methods.bank}</option>
            </NativeSelect>
            <input type="hidden" name="fund_id" value={defaultFund?.id ?? ""} />
            <Button type="submit" size="sm">
              {t.giving.addToBatch}
            </Button>
          </form>
        </CardContent>
      </Card>

      <ul className="flex flex-col divide-y rounded-md border px-3">
        {(batch.donations ?? []).map((d) => (
          <li
            key={d.id}
            className="flex items-center justify-between py-2 text-sm"
          >
            <span>
              {d.people
                ? `${d.people.first_name} ${d.people.last_name}`
                : t.giving.anonymous}
              <span className="ml-2 text-xs text-muted-foreground">
                {d.funds?.name} · {t.giving.methods[d.method]}
              </span>
            </span>
            <span className="font-medium">{peso(d.amount_cents)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
