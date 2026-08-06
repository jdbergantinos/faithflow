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
import { Textarea } from "@/components/ui/textarea";
import { requireRole } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { createSermon, deleteSermon } from "./actions";

export default async function SermonsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { supabase } = await requireRole("staff");
  const sp = await searchParams;

  const { data: sermons } = await supabase
    .from("sermons")
    .select("id, title, speaker, preached_on, series, video_url, passage")
    .order("preached_on", { ascending: false })
    .limit(100);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <h1 className="text-xl font-semibold">{t.sermons.title}</h1>

      {sp.error && (
        <Alert variant="destructive">
          <AlertDescription>{t.auth.genericError}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t.sermons.addSermon}</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={createSermon} className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="title">{t.sermons.sermonTitle}</Label>
                <Input id="title" name="title" required />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="speaker">{t.sermons.speaker}</Label>
                <Input id="speaker" name="speaker" />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="preached_on">{t.sermons.preachedOn}</Label>
                <Input id="preached_on" name="preached_on" type="date" required />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="series">{t.sermons.series}</Label>
                <Input id="series" name="series" />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="video_url">{t.sermons.videoUrl}</Label>
                <Input id="video_url" name="video_url" type="url" />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="passage">{t.sermons.passage}</Label>
                <Input id="passage" name="passage" placeholder="John 3:16-21" />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="description">{t.sermons.description}</Label>
              <Textarea id="description" name="description" rows={2} />
            </div>
            <div className="flex justify-end">
              <Button type="submit">{t.sermons.addSermon}</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {(sermons ?? []).length === 0 ? (
        <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
          {t.sermons.noSermons}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {(sermons ?? []).map((s) => (
            <li
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"
            >
              <div className="flex flex-col">
                <span className="text-sm font-medium">{s.title}</span>
                <span className="text-xs text-muted-foreground">
                  {[s.speaker, s.preached_on, s.series, s.passage]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {s.video_url && (
                  <a
                    href={s.video_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm underline underline-offset-4"
                  >
                    {t.sermons.watch}
                  </a>
                )}
                <form
                  action={async () => {
                    "use server";
                    await deleteSermon(s.id);
                  }}
                >
                  <Button type="submit" variant="ghost" size="xs">
                    {t.people.deleteNote}
                  </Button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
