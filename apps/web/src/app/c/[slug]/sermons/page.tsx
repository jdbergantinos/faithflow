import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PlayCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/dates";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: "Sermons" };

export default async function PublicSermonsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();

  const [{ data: church }, { data: sermons }] = await Promise.all([
    supabase.rpc("get_public_church", { p_slug: slug }),
    supabase.rpc("get_public_sermons", { p_slug: slug }),
  ]);
  const churchInfo = church?.[0];
  if (!churchInfo) notFound();

  return (
    <div className="flex min-h-svh flex-col bg-muted/40">
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-6 pt-12">
        <div className="text-center">
          <Link
            href={`/c/${slug}`}
            className="text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            {churchInfo.name}
          </Link>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            {t.sermons.title}
          </h1>
        </div>

        {(sermons ?? []).length === 0 ? (
          <p className="rounded-md border border-dashed bg-background p-8 text-center text-sm text-muted-foreground">
            {t.sermons.noSermons}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {(sermons ?? []).map((s) => (
              <li key={s.id} className="rounded-lg border bg-background p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-medium">{s.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {[s.speaker, formatDate(s.preached_on), s.series, s.passage]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    {s.description && (
                      <p className="mt-1 text-sm text-muted-foreground">
                        {s.description}
                      </p>
                    )}
                  </div>
                  {s.video_url && (
                    <a
                      href={s.video_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex shrink-0 items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
                    >
                      <PlayCircle className="size-4" /> {t.sermons.watch}
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
      <footer className="p-4 text-center text-xs text-muted-foreground">
        {t.publicPage.poweredBy}
      </footer>
    </div>
  );
}
