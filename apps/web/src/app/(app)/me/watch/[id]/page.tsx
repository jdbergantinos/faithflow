import Link from "next/link";
import { notFound } from "next/navigation";
import { MicVocal } from "lucide-react";
import { requireChurch } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { parseVideoEmbed } from "@/lib/video";
import { t } from "@/lib/i18n";
import { AudioPlayer, MarkOpened } from "./watch-client";

// Member sermon player (RLS: members read their church's sermon library).
export default async function WatchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { supabase, user, churchId } = await requireChurch();
  const { id } = await params;

  const { data: sermon } = await supabase
    .from("sermons")
    .select(
      "id, title, speaker, series, preached_on, passage, description, video_url, audio_url",
    )
    .eq("id", id)
    .maybeSingle();
  if (!sermon) notFound();

  // resume point for audio
  const { data: membership } = await supabase
    .from("church_memberships")
    .select("person_id")
    .eq("user_id", user.id)
    .eq("church_id", churchId)
    .single();
  let startAt = 0;
  if (membership?.person_id) {
    const { data: prog } = await supabase
      .from("sermon_progress")
      .select("position_seconds")
      .eq("sermon_id", id)
      .maybeSingle();
    startAt = prog?.position_seconds ?? 0;
  }

  const embed = sermon.video_url ? parseVideoEmbed(sermon.video_url) : null;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <Link
        href="/me?tab=watch"
        className="text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        {t.portal.backToWatch}
      </Link>

      {/* media surface */}
      {embed?.embedUrl ? (
        <>
          <div className="aspect-video overflow-hidden rounded-2xl border bg-black">
            <iframe
              src={embed.embedUrl}
              title={sermon.title}
              className="size-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
          <MarkOpened sermonId={sermon.id} />
        </>
      ) : (
        <div className="flex aspect-video items-center justify-center rounded-2xl bg-gradient-to-br from-[#004a94] via-[#0060c4] to-[#2a8fe6]">
          <MicVocal className="size-16 text-white/80" aria-hidden />
        </div>
      )}

      {/* audio player (when an audio file is attached) */}
      {sermon.audio_url && (
        <AudioPlayer
          sermonId={sermon.id}
          src={sermon.audio_url}
          startAt={startAt}
        />
      )}

      <div className="flex flex-col gap-1">
        {sermon.series && (
          <span className="text-xs font-bold uppercase tracking-wide text-[#b8ff4c]">
            {sermon.series}
          </span>
        )}
        <h1 className="text-2xl font-bold tracking-tight">{sermon.title}</h1>
        <p className="text-sm text-muted-foreground">
          {[sermon.speaker, formatDate(sermon.preached_on), sermon.passage]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>

      {sermon.description && (
        <p className="whitespace-pre-line text-sm text-muted-foreground">
          {sermon.description}
        </p>
      )}

      {/* fallback for a link we can't embed */}
      {embed && !embed.embedUrl && (
        <a
          href={embed.originalUrl}
          target="_blank"
          rel="noreferrer"
          className="text-sm text-primary underline-offset-4 hover:underline"
        >
          {t.sermons.watch} ↗
        </a>
      )}
    </div>
  );
}
