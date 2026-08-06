import Link from "next/link";
import { Plus, Upload, Download } from "lucide-react";
import { displayName, MEMBER_STATUSES } from "@faithflow/core";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { NativeSelect } from "@/components/native-select";
import { requireRole } from "@/lib/auth";
import { t } from "@/lib/i18n";

const PAGE_SIZE = 50;

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline"> = {
  member: "default",
  regular: "secondary",
  visitor: "outline",
  inactive: "outline",
};

export default async function PeoplePage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    page?: string;
    archived?: string;
  }>;
}) {
  const { supabase } = await requireRole("staff");
  const params = await searchParams;

  const q = (params.q ?? "").trim();
  const status = MEMBER_STATUSES.find((s) => s === params.status) ?? "";
  const showArchived = params.archived === "1";
  const page = Math.max(1, Number(params.page) || 1);
  const from = (page - 1) * PAGE_SIZE;

  let query = supabase
    .from("people")
    .select(
      "id, first_name, last_name, nickname, phone, email, member_status",
      { count: "exact" },
    );

  query = showArchived
    ? query.not("archived_at", "is", null)
    : query.is("archived_at", null);

  if (status) query = query.eq("member_status", status);
  if (q) {
    const safe = q.replace(/[(),.%]/g, " ").trim();
    if (safe) {
      query = query.or(
        `first_name.ilike.%${safe}%,last_name.ilike.%${safe}%,phone.ilike.%${safe}%,email.ilike.%${safe}%`,
      );
    }
  }

  const { data: people, count } = await query
    .order("last_name")
    .order("first_name")
    .range(from, from + PAGE_SIZE - 1);

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const pageHref = (p: number) => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (status) sp.set("status", status);
    if (showArchived) sp.set("archived", "1");
    if (p > 1) sp.set("page", String(p));
    const qs = sp.toString();
    return `/people${qs ? `?${qs}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">
          {t.people.title}{" "}
          <span className="text-sm font-normal text-muted-foreground">
            ({total})
          </span>
        </h1>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            render={
              // Route handler download, not a page — plain anchor on purpose.
              <a href="/people/export" download />
            }
          >
            <Download /> {t.people.exportCsv}
          </Button>
          <Button
            variant="outline"
            size="sm"
            render={<Link href="/people/import" />}
          >
            <Upload /> {t.people.importCsv}
          </Button>
          <Button size="sm" render={<Link href="/people/new" />}>
            <Plus /> {t.people.addPerson}
          </Button>
        </div>
      </div>

      <form method="get" className="flex flex-wrap items-center gap-2">
        <Input
          name="q"
          defaultValue={q}
          placeholder={t.people.searchPlaceholder}
          className="max-w-xs"
        />
        <NativeSelect name="status" defaultValue={status} className="w-44">
          <option value="">{t.people.allStatuses}</option>
          {Object.entries(t.people.statuses).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
        {showArchived && <input type="hidden" name="archived" value="1" />}
        <Button type="submit" variant="secondary" size="sm">
          Search
        </Button>
        <Link
          href={showArchived ? "/people" : "/people?archived=1"}
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          {showArchived ? t.people.title : t.people.archived}
        </Link>
      </form>

      {people && people.length > 0 ? (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.people.name}</TableHead>
                <TableHead>{t.people.phone}</TableHead>
                <TableHead className="hidden md:table-cell">
                  {t.people.email}
                </TableHead>
                <TableHead>{t.people.status}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {people.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <Link
                      href={`/people/${p.id}`}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {displayName(p)}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {p.phone ?? "—"}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {p.email ?? "—"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={STATUS_VARIANT[p.member_status] ?? "outline"}
                    >
                      {t.people.statuses[p.member_status] ?? p.member_status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
          {q || status ? t.people.noResults : t.people.empty}
        </p>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Button
                variant="outline"
                size="sm"
                render={<Link href={pageHref(page - 1)} />}
              >
                Previous
              </Button>
            )}
            {page < totalPages && (
              <Button
                variant="outline"
                size="sm"
                render={<Link href={pageHref(page + 1)} />}
              >
                Next
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
