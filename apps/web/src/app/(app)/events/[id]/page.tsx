import Link from "next/link";
import { notFound } from "next/navigation";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireChurch, requireRole } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { EventFields } from "../event-fields";
import { setRegistrationStatus, updateEvent } from "../actions";

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ message?: string; error?: string }>;
}) {
  const { supabase } = await requireRole("staff");
  const { id } = await params;
  const sp = await searchParams;

  const [{ data: event }, { data: church }] = await Promise.all([
    supabase
      .from("events")
      .select(
        "*, event_registrations(id, guest_name, guest_phone, guest_email, quantity, status, created_at, people(id, first_name, last_name))",
      )
      .eq("id", id)
      .maybeSingle(),
    (async () => {
      const { churchId } = await requireChurch();
      return supabase.from("churches").select("slug").eq("id", churchId).single();
    })(),
  ]);

  if (!event) notFound();

  const registrations = (event.event_registrations ?? []).sort((a, b) =>
    a.created_at.localeCompare(b.created_at),
  );
  const confirmed = registrations
    .filter((r) => r.status === "confirmed")
    .reduce((sum, r) => sum + r.quantity, 0);

  const update = updateEvent.bind(null, event.id);
  const publicUrl =
    event.visibility === "public" && church?.slug
      ? `/c/${church.slug}/events/${event.id}`
      : null;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          {event.title}
          <Badge variant="secondary">
            {t.events.visibilities[event.visibility]}
          </Badge>
        </h1>
        {publicUrl && (
          <Button variant="outline" size="sm" render={<Link href={publicUrl} />}>
            Public page ↗
          </Button>
        )}
      </div>

      {sp.message === "saved" && (
        <Alert>
          <AlertDescription>Saved.</AlertDescription>
        </Alert>
      )}
      {sp.error && (
        <Alert variant="destructive">
          <AlertDescription>{t.auth.genericError}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t.nav.settings}</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={update} className="flex flex-col gap-4">
              <EventFields defaults={event} />
              <div className="flex justify-end">
                <Button type="submit">{t.common.save}</Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.events.registrations}</CardTitle>
            <CardDescription>
              {t.events.registrationCount(confirmed, event.capacity)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {registrations.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t.events.noRegistrations}
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t.events.guestName}</TableHead>
                    <TableHead>{t.events.quantity}</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {registrations.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>
                        {r.people ? (
                          <Link
                            href={`/people/${r.people.id}`}
                            className="underline-offset-4 hover:underline"
                          >
                            {r.people.first_name} {r.people.last_name}
                          </Link>
                        ) : (
                          <span>
                            {r.guest_name}
                            <span className="block text-xs text-muted-foreground">
                              {[r.guest_phone, r.guest_email]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          </span>
                        )}
                      </TableCell>
                      <TableCell>{r.quantity}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            r.status === "confirmed"
                              ? "default"
                              : r.status === "waitlist"
                                ? "secondary"
                                : "outline"
                          }
                        >
                          {t.events.statuses[r.status]}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {r.status === "waitlist" && (
                          <form
                            action={async () => {
                              "use server";
                              await setRegistrationStatus(
                                event.id,
                                r.id,
                                "confirmed",
                              );
                            }}
                            className="inline"
                          >
                            <Button type="submit" variant="secondary" size="xs">
                              {t.events.promote}
                            </Button>
                          </form>
                        )}{" "}
                        {r.status !== "cancelled" && (
                          <form
                            action={async () => {
                              "use server";
                              await setRegistrationStatus(
                                event.id,
                                r.id,
                                "cancelled",
                              );
                            }}
                            className="inline"
                          >
                            <Button type="submit" variant="ghost" size="xs">
                              {t.events.cancel}
                            </Button>
                          </form>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
