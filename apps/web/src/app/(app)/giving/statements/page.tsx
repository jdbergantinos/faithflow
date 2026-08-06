import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireRole } from "@/lib/auth";
import { t } from "@/lib/i18n";

function peso(cents: number) {
  return `₱${(cents / 100).toLocaleString("en-PH", { minimumFractionDigits: 2 })}`;
}

export default async function StatementsPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const { supabase } = await requireRole("staff");
  const params = await searchParams;
  const currentYear = new Date().getFullYear();
  const year = Number(params.year) || currentYear;

  const { data: donations } = await supabase
    .from("donations")
    .select("amount_cents, person_id, people(id, first_name, last_name)")
    .eq("status", "succeeded")
    .not("person_id", "is", null)
    .gte("given_at", `${year}-01-01`)
    .lt("given_at", `${year + 1}-01-01`)
    .limit(10000);

  const byPerson = new Map<
    string,
    { name: string; total: number; count: number }
  >();
  for (const d of donations ?? []) {
    if (!d.people) continue;
    const entry = byPerson.get(d.people.id) ?? {
      name: `${d.people.last_name}, ${d.people.first_name}`,
      total: 0,
      count: 0,
    };
    entry.total += d.amount_cents;
    entry.count += 1;
    byPerson.set(d.people.id, entry);
  }
  const rows = [...byPerson.entries()].sort((a, b) =>
    a[1].name.localeCompare(b[1].name),
  );

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">{t.giving.statementsTitle}</h1>
        <div className="flex gap-1">
          {[currentYear - 1, currentYear].map((y) => (
            <Button
              key={y}
              variant={y === year ? "secondary" : "ghost"}
              size="sm"
              render={<Link href={`/giving/statements?year=${y}`} />}
            >
              {y}
            </Button>
          ))}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{year}</CardTitle>
          <CardDescription>
            {rows.length} givers · BIR-friendly printable statements
          </CardDescription>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t.giving.noDonations}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t.people.name}</TableHead>
                  <TableHead>Gifts</TableHead>
                  <TableHead>{t.giving.total}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map(([personId, r]) => (
                  <TableRow key={personId}>
                    <TableCell>{r.name}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {r.count}
                    </TableCell>
                    <TableCell className="font-medium">
                      {peso(r.total)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="xs"
                        render={
                          <Link
                            href={`/giving/statements/${personId}?year=${year}`}
                          />
                        }
                      >
                        {t.giving.printStatement}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
