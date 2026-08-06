import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requireRole } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { createBatch } from "../actions";

function peso(cents: number) {
  return `₱${(cents / 100).toLocaleString("en-PH", { minimumFractionDigits: 2 })}`;
}

export default async function BatchesPage() {
  const { supabase } = await requireRole("staff");

  const { data: batches } = await supabase
    .from("donation_batches")
    .select("id, name, batch_date, total_cents, donations(count)")
    .order("batch_date", { ascending: false })
    .limit(50);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <h1 className="text-xl font-semibold">{t.giving.batches}</h1>

      <Card>
        <CardHeader>
          <CardTitle>{t.giving.newBatch}</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={createBatch} className="flex flex-wrap items-end gap-3">
            <div className="flex min-w-48 flex-1 flex-col gap-2">
              <Label htmlFor="name">{t.giving.batchName}</Label>
              <Input
                id="name"
                name="name"
                placeholder="Sunday AM offering"
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="batch_date">{t.giving.batchDate}</Label>
              <Input id="batch_date" name="batch_date" type="date" />
            </div>
            <Button type="submit" size="sm">
              {t.giving.newBatch}
            </Button>
          </form>
        </CardContent>
      </Card>

      <ul className="flex flex-col gap-2">
        {(batches ?? []).map((b) => (
          <li
            key={b.id}
            className="flex items-center justify-between gap-2 rounded-md border p-3"
          >
            <div className="flex flex-col">
              <Link
                href={`/giving/batches/${b.id}`}
                className="text-sm font-medium underline-offset-4 hover:underline"
              >
                {b.name}
              </Link>
              <span className="text-xs text-muted-foreground">
                {b.batch_date} · {b.donations?.[0]?.count ?? 0} entries
              </span>
            </div>
            <span className="text-sm font-medium">{peso(b.total_cents)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
