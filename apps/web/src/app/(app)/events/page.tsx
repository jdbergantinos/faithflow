import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { t } from "@/lib/i18n";

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { supabase } = await requireRole("staff");
  const params = await searchParams;
  const showPast = params.view === "past";

  let query = supabase
    .from("events")
    .select(
      "id, title, starts_at, location, visibility, registration_open, capacity, event_registrations(quantity, status)",
    );
  query = showPast
    ? query.lt("starts_at", new Date().toISOString()).order("starts_at", { ascending: false })
    : query.gte("starts_at", new Date().toISOString()).order("starts_at");

  const { data: events } = await query.limit(100);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">{t.events.title}</h1>
        <div className="flex items-center gap-2">
          <Button
            variant={showPast ? "ghost" : "secondary"}
            size="sm"
            render={<Link href="/events" />}
          >
            {t.events.upcoming}
          </Button>
          <Button
            variant={showPast ? "secondary" : "ghost"}
            size="sm"
            render={<Link href="/events?view=past" />}
          >
            {t.events.past}
          </Button>
          <Button size="sm" render={<Link href="/events/new" />}>
            <Plus /> {t.events.addEvent}
          </Button>
        </div>
      </div>

      {events && events.length > 0 ? (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.events.eventTitle}</TableHead>
                <TableHead>{t.events.startsAt}</TableHead>
                <TableHead className="hidden md:table-cell">
                  {t.events.location}
                </TableHead>
                <TableHead>{t.events.visibility}</TableHead>
                <TableHead>{t.events.registrations}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {events.map((e) => {
                const confirmed = (e.event_registrations ?? [])
                  .filter((r) => r.status === "confirmed")
                  .reduce((sum, r) => sum + r.quantity, 0);
                return (
                  <TableRow key={e.id}>
                    <TableCell>
                      <Link
                        href={`/events/${e.id}`}
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        {e.title}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDateTime(e.starts_at)}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {e.location ?? "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {t.events.visibilities[e.visibility]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {t.events.registrationCount(confirmed, e.capacity)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
          {t.events.noEvents}
        </p>
      )}
    </div>
  );
}
