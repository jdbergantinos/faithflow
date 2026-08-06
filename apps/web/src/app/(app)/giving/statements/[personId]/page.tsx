import { notFound } from "next/navigation";
import { requireChurch, requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { t } from "@/lib/i18n";
import { PrintButton } from "./print-button";

function peso(cents: number) {
  return `₱${(cents / 100).toLocaleString("en-PH", { minimumFractionDigits: 2 })}`;
}

// Printable annual statement — browser print → PDF (62mm labels aside,
// churches print these on A4/letter; no server-side PDF pipeline needed).
export default async function StatementPage({
  params,
  searchParams,
}: {
  params: Promise<{ personId: string }>;
  searchParams: Promise<{ year?: string }>;
}) {
  const { supabase } = await requireRole("staff");
  const { churchId } = await requireChurch();
  const { personId } = await params;
  const sp = await searchParams;
  const year = Number(sp.year) || new Date().getFullYear();

  const [{ data: person }, { data: church }, { data: donations }] =
    await Promise.all([
      supabase
        .from("people")
        .select("first_name, last_name, address:households(address, city, province)")
        .eq("id", personId)
        .maybeSingle(),
      supabase
        .from("churches")
        .select("name, address, city, province")
        .eq("id", churchId)
        .single(),
      supabase
        .from("donations")
        .select("given_at, amount_cents, method, funds(name)")
        .eq("person_id", personId)
        .eq("status", "succeeded")
        .gte("given_at", `${year}-01-01`)
        .lt("given_at", `${year + 1}-01-01`)
        .order("given_at"),
    ]);

  if (!person || !church) notFound();

  const total = (donations ?? []).reduce((acc, d) => acc + d.amount_cents, 0);
  const personName = `${person.first_name} ${person.last_name}`;

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="mb-4 flex justify-end print:hidden">
        <PrintButton />
      </div>

      <div className="rounded-lg border bg-background p-8 print:border-0 print:p-0">
        <div className="mb-8 text-center">
          <h1 className="text-xl font-semibold">{church.name}</h1>
          <p className="text-sm text-muted-foreground">
            {[church.address, church.city, church.province]
              .filter(Boolean)
              .join(", ")}
          </p>
          <h2 className="mt-6 text-lg font-medium">
            {t.giving.statementFor(personName, year)}
          </h2>
        </div>

        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="py-2">Date</th>
              <th className="py-2">{t.giving.fund}</th>
              <th className="py-2">{t.giving.method}</th>
              <th className="py-2 text-right">{t.giving.amount}</th>
            </tr>
          </thead>
          <tbody>
            {(donations ?? []).map((d, i) => (
              <tr key={i} className="border-b">
                <td className="py-1.5">{formatDate(d.given_at)}</td>
                <td className="py-1.5">{d.funds?.name}</td>
                <td className="py-1.5">{t.giving.methods[d.method]}</td>
                <td className="py-1.5 text-right">{peso(d.amount_cents)}</td>
              </tr>
            ))}
            <tr>
              <td colSpan={3} className="py-3 font-semibold">
                {t.giving.total}
              </td>
              <td className="py-3 text-right font-semibold">{peso(total)}</td>
            </tr>
          </tbody>
        </table>

        <p className="mt-8 text-xs text-muted-foreground">
          {t.giving.statementFooter}
        </p>
      </div>
    </div>
  );
}
