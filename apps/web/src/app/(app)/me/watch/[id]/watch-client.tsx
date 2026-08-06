"use client";

import { useEffect, useRef } from "react";
import { saveSermonProgress } from "../../actions";

/** Native audio player that resumes and saves listening progress. */
export function AudioPlayer({
  sermonId,
  src,
  startAt,
}: {
  sermonId: string;
  src: string;
  startAt: number;
}) {
  const ref = useRef<HTMLAudioElement>(null);
  const lastSaved = useRef(0);

  useEffect(() => {
    const el = ref.current;
    if (el && startAt > 0 && startAt < (el.duration || Infinity)) {
      el.currentTime = startAt;
    }
  }, [startAt]);

  const save = (completed: boolean) => {
    const el = ref.current;
    if (el) void saveSermonProgress(sermonId, el.currentTime, completed);
  };

  return (
    <audio
      ref={ref}
      src={src}
      controls
      className="w-full"
      onTimeUpdate={() => {
        const now = Date.now();
        if (now - lastSaved.current > 15_000) {
          lastSaved.current = now;
          save(false);
        }
      }}
      onPause={() => save(ref.current?.ended ?? false)}
      onEnded={() => save(true)}
    />
  );
}

/** Embedded video can't report position; record that it was opened so it
 *  surfaces under "Keep watching." */
export function MarkOpened({ sermonId }: { sermonId: string }) {
  useEffect(() => {
    void saveSermonProgress(sermonId, 0, false);
  }, [sermonId]);
  return null;
}
