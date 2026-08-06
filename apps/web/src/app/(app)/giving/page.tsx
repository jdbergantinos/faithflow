import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/native-select";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { t } from "@/lib/i18n";
import { confirmDonation, rejectDonation } from "./actions";

function peso(cents: number) {
  return `₱${(cents / 100).toLocaleString("en-PH", { minimumFractionDigits: 2 })}`;
}

export default async function GivingPage() {
  const { supabase } = await requireRole("staff");

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const [{ data: pending }, { data: recent }, { data: monthDonations }, { data: people }] =
    await Promise.all([
      supabase
        .from("donations")
        .select("id, amount_cents, method, donor_name, donor_contact, proof_path, given_at, funds(name)")
        .eq("status", "pending")
        .order("given_at"),
      supabase
        .from("donations")
        .select("id, amount_cents, method, status, given_at, donor_name, people(id, first_name, last_name), funds(name)")
        .neq("status", "pending")
        .order("given_at", { ascending: false })
        .limit(25),
      supabase
        .from("donations")
        .select("amount_cents")
        .eq("status", "succeeded")
        .gte("given_at", monthStart.toISOString()),
      supabase
        .from("people")
        .select("id, first_name, last_name")
        .is("archived_at", null)
        .order("last_name")
        .limit(500),
    ]);

  const monthTotal = (monthDonations ?? []).reduce(
    (acc, d) => acc + d.amount_cents,
    0,
  );

  // Signed URLs for proof screenshots (storage RLS scopes to this church).
  const pendingWithProofs = await Promise.all(
    (pending ?? []).map(async (d) => {
      let proofUrl: string | null = null;
      if (d.proof_path) {
        const { data } = await supabase.storage
          .from("giving-proofs")
          .createSignedUrl(d.proof_path, 3600);
        proofUrl = data?.signedUrl ?? null;
      }
      return { ...d, proofUrl };
    }),
  );

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">
          {t.giving.title}{" "}
          <span className="text-sm font-normal text-muted-foreground">
            {t.giving.thisMonth}: {peso(monthTotal)}
          </span>
        </h1>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            render={<Link href="/giving/campaigns" />}
          >
            {t.giving.campaigns}
          </Button>
          <Button
            variant="outline"
            size="sm"
            render={<Link href="/giving/batches" />}
          >
            {t.giving.batches}
          </Button>
          <Button
            variant="outline"
            size="sm"
            render={<Link href="/giving/statements" />}
          >
            {t.giving.statements}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {t.giving.pendingQueue}{" "}
            {pendingWithProofs.length > 0 && (
              <Badge>{pendingWithProofs.length}</Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {pendingWithProofs.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.giving.noPending}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {pendingWithProofs.map((d) => (
                <li key={d.id} className="rounded-md border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">
                        {peso(d.amount_cents)} · {t.giving.methods[d.method]} ·{" "}
                        {d.funds?.name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {d.donor_name}
                        {d.donor_contact && ` · ${d.donor_contact}`} ·{" "}
                        {formatDateTime(d.given_at)}
                      </span>
                    </div>
                    {d.proofUrl && (
                      <a
                        href={d.proofUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm underline underline-offset-4"
                      >
                        {t.giving.viewProof}
                      </a>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <form
                      action={confirmDonation.bind(null, d.id)}
                      className="flex flex-1 flex-wrap items-center gap-2"
                    >
                      <NativeSelect
                        name="person_id"
                        className="min-w-44 flex-1"
                        defaultValue=""
                      >
                        <option value="">{t.giving.anonymous}</option>
                        {(people ?? []).map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.last_name}, {p.first_name}
                          </option>
                        ))}
                      </NativeSelect>
                      <Button type="submit" size="sm">
                        {t.giving.confirm}
                      </Button>
                    </form>
                    <form
                      action={async () => {
                        "use server";
                        await rejectDonation(d.id);
                      }}
                    >
                      <Button type="submit" variant="ghost" size="sm">
                        {t.giving.reject}
                      </Button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.giving.recent}</CardTitle>
        </CardHeader>
        <CardContent>
          {(recent ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t.giving.noDonations}
            </p>
          ) : (
            <ul className="flex flex-col divide-y">
              {(recent ?? []).map((d) => (
                <li
                  key={d.id}
                  className="flex items-center justify-between gap-2 py-2 text-sm"
                >
                  <span>
                    {d.people ? (
                      <Link
                        href={`/people/${d.people.id}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {d.people.first_name} {d.people.last_name}
                      </Link>
                    ) : (
                      (d.donor_name ?? t.giving.anonymous)
                    )}
                    <span className="ml-2 text-xs text-muted-foreground">
                      {d.funds?.name} · {t.giving.methods[d.method]} ·{" "}
                      {formatDateTime(d.given_at)}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-medium">{peso(d.amount_cents)}</span>
                    <Badge
                      variant={d.status === "succeeded" ? "secondary" : "outline"}
                    >
                      {t.giving.statuses[d.status]}
                    </Badge>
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
