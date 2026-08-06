import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requireRole } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { addSong, createService } from "./actions";

export default async function WorshipPage() {
  const { supabase } = await requireRole("staff");

  const [{ data: services }, { data: songs }] = await Promise.all([
    supabase
      .from("services")
      .select("id, title, service_date, service_time, series, service_plan_items(count)")
      .order("service_date", { ascending: false })
      .limit(30),
    supabase
      .from("songs")
      .select("id, title, artist, default_key, ccli_number, bpm")
      .order("title")
      .limit(200),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <h1 className="text-xl font-semibold">{t.worship.title}</h1>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t.worship.services}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <form
              action={createService}
              className="grid grid-cols-2 items-end gap-2"
            >
              <div className="col-span-2 flex flex-col gap-2">
                <Label htmlFor="title">{t.worship.serviceTitle}</Label>
                <Input
                  id="title"
                  name="title"
                  placeholder="Sunday Worship Service"
                  required
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="service_date">{t.worship.serviceDate}</Label>
                <Input id="service_date" name="service_date" type="date" required />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="service_time">{t.worship.serviceTime}</Label>
                <Input id="service_time" name="service_time" type="time" />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="series">{t.worship.series}</Label>
                <Input id="series" name="series" />
              </div>
              <Button type="submit" size="sm">
                {t.worship.addService}
              </Button>
            </form>

            {(services ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t.worship.noServices}
              </p>
            ) : (
              <ul className="flex flex-col gap-1">
                {(services ?? []).map((s) => (
                  <li key={s.id}>
                    <Link
                      href={`/worship/${s.id}`}
                      className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-muted"
                    >
                      <span className="font-medium">{s.title}</span>
                      <span className="text-xs text-muted-foreground">
                        {s.service_date}
                        {s.service_time && ` · ${s.service_time.slice(0, 5)}`} ·{" "}
                        {s.service_plan_items?.[0]?.count ?? 0} items
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.worship.songs}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <form action={addSong} className="grid grid-cols-4 items-end gap-2">
              <div className="col-span-2 flex flex-col gap-2">
                <Label htmlFor="song-title">{t.worship.songTitle}</Label>
                <Input id="song-title" name="title" required />
              </div>
              <div className="col-span-2 flex flex-col gap-2">
                <Label htmlFor="artist">{t.worship.artist}</Label>
                <Input id="artist" name="artist" />
              </div>
              <Input name="default_key" placeholder={t.worship.defaultKey} />
              <Input name="ccli_number" placeholder={t.worship.ccli} />
              <Input name="bpm" type="number" placeholder={t.worship.bpm} />
              <Button type="submit" size="sm">
                {t.worship.addSong}
              </Button>
            </form>

            {(songs ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t.worship.noSongs}
              </p>
            ) : (
              <ul className="flex flex-col divide-y">
                {(songs ?? []).map((song) => (
                  <li key={song.id} className="py-1.5 text-sm">
                    <span className="font-medium">{song.title}</span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      {[
                        song.artist,
                        song.default_key && `Key ${song.default_key}`,
                        song.bpm && `${song.bpm} BPM`,
                        song.ccli_number && `CCLI ${song.ccli_number}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
