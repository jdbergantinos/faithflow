import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, CalendarDays, MapPin, Radio } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/dates";
import { t } from "@/lib/i18n";

// Public church mini-page — no auth required (allowed in proxy.ts).
async function getChurch(slug: string) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_public_church", { p_slug: slug });
  return data?.[0] ?? null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const church = await getChurch(slug);
  return { title: church?.name ?? t.publicPage.notFound };
}

export default async function PublicChurchPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const church = await getChurch(slug);
  if (!church) notFound();

  const supabase = await createClient();
  const [{ data: events }, { data: publicSettings }] = await Promise.all([
    supabase.rpc("get_public_events", { p_slug: slug }),
    supabase.rpc("get_public_church_settings", { p_slug: slug }),
  ]);
  const livestreamUrl = (publicSettings as { livestream_url?: string } | null)
    ?.livestream_url;

  const location = [church.address, church.city, church.province]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="flex min-h-svh flex-col bg-muted/40">
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
        {church.logo_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={church.logo_url}
            alt=""
            className="size-20 rounded-full object-cover"
          />
        )}
        <h1 className="text-3xl font-semibold tracking-tight">
          {church.name}
        </h1>
        {location && (
          <p className="flex items-center gap-1.5 text-muted-foreground">
            <MapPin className="size-4" />
            {location}
          </p>
        )}
        <div className="mt-4 rounded-lg border bg-background p-6 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">{t.publicPage.visitUs}</p>
          <p className="mt-1">{location || church.name}</p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <Link
            href={`/c/${slug}/give`}
            className="rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/80"
          >
            {t.giving.give} ♥
          </Link>
          {livestreamUrl && (
            <a
              href={livestreamUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 rounded-lg border bg-background px-6 py-2.5 text-sm font-medium hover:bg-muted"
            >
              <Radio className="size-4" /> {t.sermons.watchLive}
            </a>
          )}
          <Link
            href={`/c/${slug}/sermons`}
            className="flex items-center gap-1.5 rounded-lg border bg-background px-6 py-2.5 text-sm font-medium hover:bg-muted"
          >
            <BookOpen className="size-4" /> {t.sermons.title}
          </Link>
        </div>

        {events && events.length > 0 && (
          <div className="w-full rounded-lg border bg-background p-6 text-left">
            <p className="mb-3 font-medium">{t.events.upcomingEvents}</p>
            <ul className="flex flex-col gap-3">
              {events.map((e) => (
                <li key={e.id}>
                  <Link
                    href={`/c/${slug}/events/${e.id}`}
                    className="flex items-start gap-2 text-sm underline-offset-4 hover:underline"
                  >
                    <CalendarDays className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <span>
                      {e.title}
                      <span className="block text-xs text-muted-foreground">
                        {formatDateTime(e.starts_at)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </main>
      <footer className="flex flex-col items-center gap-1 p-4 text-center text-xs text-muted-foreground">
        <div className="flex gap-3">
          <Link href="/legal/privacy" className="underline underline-offset-4">
            Privacy
          </Link>
          <Link href="/legal/terms" className="underline underline-offset-4">
            Terms
          </Link>
        </div>
        <span>{t.publicPage.poweredBy}</span>
      </footer>
    </div>
  );
}
