import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarDays, MapPin } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/server";
import { formatDateTimeFull } from "@/lib/dates";
import { t } from "@/lib/i18n";
import { registerForEvent } from "./actions";

async function getEvent(slug: string, eventId: string) {
  const supabase = await createClient();
  const { data: events } = await supabase.rpc("get_public_events", {
    p_slug: slug,
  });
  return events?.find((e) => e.id === eventId) ?? null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; eventId: string }>;
}): Promise<Metadata> {
  const { slug, eventId } = await params;
  const event = await getEvent(slug, eventId);
  return { title: event?.title ?? t.publicPage.notFound };
}

export default async function PublicEventPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; eventId: string }>;
  searchParams: Promise<{ registered?: string; error?: string }>;
}) {
  const { slug, eventId } = await params;
  const sp = await searchParams;
  const event = await getEvent(slug, eventId);
  if (!event) notFound();

  const register = registerForEvent.bind(null, slug, eventId);
  const spotsLeft =
    event.capacity !== null
      ? Math.max(0, event.capacity - Number(event.confirmed_count))
      : null;

  return (
    <div className="flex min-h-svh flex-col bg-muted/40">
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-6">
        <div className="flex flex-col gap-2 pt-8 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">
            {event.title}
          </h1>
          <p className="flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
            <CalendarDays className="size-4" />
            {formatDateTimeFull(event.starts_at)}
          </p>
          {event.location && (
            <p className="flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="size-4" />
              {event.location}
            </p>
          )}
          {event.description && (
            <p className="mt-2 whitespace-pre-wrap text-sm">{event.description}</p>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>
              {t.events.register}
              {event.price_cents > 0 ? (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  ₱{(event.price_cents / 100).toFixed(2)} / seat — pay at the venue
                </span>
              ) : (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  {t.events.free}
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {sp.registered === "confirmed" && (
              <Alert>
                <AlertDescription>{t.events.registered}</AlertDescription>
              </Alert>
            )}
            {sp.registered === "waitlist" && (
              <Alert>
                <AlertDescription>{t.events.waitlisted}</AlertDescription>
              </Alert>
            )}
            {sp.error && (
              <Alert variant="destructive">
                <AlertDescription>
                  {sp.error === "closed"
                    ? t.events.registrationClosed
                    : sp.error === "rate"
                      ? t.auth.tooManyRequests
                      : t.auth.genericError}
                </AlertDescription>
              </Alert>
            )}

            {event.registration_open && !sp.registered ? (
              <form action={register} className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="name">{t.events.guestName}</Label>
                  <Input id="name" name="name" required minLength={2} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="phone">{t.events.guestPhone}</Label>
                    <Input id="phone" name="phone" type="tel" />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="email">{t.events.guestEmail}</Label>
                    <Input id="email" name="email" type="email" />
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="quantity">{t.events.quantity}</Label>
                  <Input
                    id="quantity"
                    name="quantity"
                    type="number"
                    min={1}
                    max={20}
                    defaultValue={1}
                    className="w-24"
                  />
                  {spotsLeft !== null && (
                    <p className="text-xs text-muted-foreground">
                      {spotsLeft} spots left
                    </p>
                  )}
                </div>
                <Button type="submit">{t.events.register}</Button>
              </form>
            ) : !event.registration_open ? (
              <p className="text-sm text-muted-foreground">
                {t.events.registrationClosed}
              </p>
            ) : null}
          </CardContent>
        </Card>
      </main>
      <footer className="p-4 text-center text-xs text-muted-foreground">
        {t.publicPage.poweredBy}
      </footer>
    </div>
  );
}
