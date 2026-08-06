import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/native-select";
import { requireRole } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { addPlanItem, removePlanItem } from "../actions";

export default async function ServicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { supabase } = await requireRole("staff");
  const { id } = await params;

  const [{ data: service }, { data: songs }] = await Promise.all([
    supabase
      .from("services")
      .select(
        "id, title, service_date, service_time, series, notes, service_plan_items(id, sort_order, type, title, duration_seconds, songs(title, default_key))",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("songs").select("id, title, default_key").order("title").limit(200),
  ]);

  if (!service) notFound();

  const { data: team } = await supabase
    .from("volunteer_assignments")
    .select("id, status, people(first_name, last_name), teams(name), team_positions(name)")
    .eq("serve_on", service.service_date)
    .neq("status", "declined");

  const items = (service.service_plan_items ?? []).sort(
    (a, b) => a.sort_order - b.sort_order,
  );
  const totalMinutes = Math.round(
    items.reduce((acc, item) => acc + (item.duration_seconds ?? 0), 0) / 60,
  );
  const add = addPlanItem.bind(null, service.id);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon-sm" render={<Link href="/worship" />}>
          <ArrowLeft />
        </Button>
        <h1 className="text-xl font-semibold">
          {service.title}{" "}
          <span className="text-sm font-normal text-muted-foreground">
            {service.service_date}
            {service.service_time && ` · ${service.service_time.slice(0, 5)}`}
            {service.series && ` · ${service.series}`}
          </span>
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t.worship.plan}</CardTitle>
            <CardDescription>
              {t.worship.totalDuration(totalMinutes)}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {items.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t.worship.noItems}
              </p>
            ) : (
              <ol className="flex flex-col divide-y">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 py-2 text-sm"
                  >
                    <span className="flex items-center gap-2">
                      <Badge variant="outline">
                        {t.worship.itemTypes[item.type]}
                      </Badge>
                      <span className="font-medium">{item.title}</span>
                      {item.songs && (
                        <span className="text-xs text-muted-foreground">
                          {item.songs.title}
                          {item.songs.default_key &&
                            ` (${item.songs.default_key})`}
                        </span>
                      )}
                    </span>
                    <span className="flex items-center gap-3">
                      {item.duration_seconds !== null && (
                        <span className="text-xs text-muted-foreground">
                          {Math.round((item.duration_seconds ?? 0) / 60)}m
                        </span>
                      )}
                      <form
                        action={async () => {
                          "use server";
                          await removePlanItem(service.id, item.id);
                        }}
                      >
                        <button
                          type="submit"
                          className="text-xs text-muted-foreground underline-offset-4 hover:underline"
                        >
                          {t.worship.remove}
                        </button>
                      </form>
                    </span>
                  </li>
                ))}
              </ol>
            )}

            <form
              action={add}
              className="grid grid-cols-2 items-end gap-2 border-t pt-4 md:grid-cols-5"
            >
              <Input
                name="title"
                placeholder={t.worship.itemTitle}
                className="col-span-2"
                required
              />
              <NativeSelect name="type" defaultValue="song">
                {Object.entries(t.worship.itemTypes).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
              <NativeSelect name="song_id" defaultValue="">
                <option value="">{t.worship.noSong}</option>
                {(songs ?? []).map((song) => (
                  <option key={song.id} value={song.id}>
                    {song.title}
                  </option>
                ))}
              </NativeSelect>
              <div className="flex gap-2">
                <Input
                  name="duration_minutes"
                  type="number"
                  min={0}
                  placeholder={t.worship.duration}
                  className="w-20"
                />
                <Button type="submit" size="sm">
                  {t.worship.addItem}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.worship.team}</CardTitle>
          </CardHeader>
          <CardContent>
            {(team ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t.worship.noTeam}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {(team ?? []).map((a) => (
                  <li key={a.id} className="flex items-center justify-between text-sm">
                    <span>
                      {a.people?.first_name} {a.people?.last_name}
                      <span className="block text-xs text-muted-foreground">
                        {[a.teams?.name, a.team_positions?.name]
                          .filter(Boolean)
                          .join(" — ")}
                      </span>
                    </span>
                    <Badge
                      variant={a.status === "accepted" ? "default" : "secondary"}
                    >
                      {t.volunteers.statuses[a.status]}
                    </Badge>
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
