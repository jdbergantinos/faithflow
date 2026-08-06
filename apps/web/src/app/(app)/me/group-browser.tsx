"use client";

import { useMemo, useState } from "react";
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
import { t } from "@/lib/i18n";

export interface OpenGroup {
  id: string;
  name: string;
  description: string | null;
  type: string;
  meeting_day: string | null;
  meeting_time: string | null;
  location: string | null;
  capacity: number | null;
  member_count: number;
  my_status: string;
}

const TYPE_FILTERS = ["all", "small_group", "class", "ministry", "team"] as const;

export function GroupBrowser({
  groups,
  joinAction,
}: {
  groups: OpenGroup[];
  joinAction: (formData: FormData) => void;
}) {
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return groups.filter(
      (g) =>
        (typeFilter === "all" || g.type === typeFilter) &&
        (!q ||
          g.name.toLowerCase().includes(q) ||
          (g.description ?? "").toLowerCase().includes(q) ||
          (g.location ?? "").toLowerCase().includes(q)),
    );
  }, [groups, query, typeFilter]);

  const typeLabel = (type: string) =>
    type === "all"
      ? t.portal.groupTypeAll
      : (t.groups.types as Record<string, string>)[type] ?? type;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.portal.searchGroups}
          className="max-w-xs"
        />
        <div className="flex flex-wrap gap-1">
          {TYPE_FILTERS.map((type) => (
            <Button
              key={type}
              type="button"
              size="xs"
              variant={typeFilter === type ? "default" : "outline"}
              onClick={() => setTypeFilter(type)}
            >
              {typeLabel(type)}
            </Button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.portal.noOpenGroups}</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {filtered.map((g) => {
            const full =
              g.capacity !== null && g.member_count >= g.capacity;
            return (
              <Card key={g.id} className="flex flex-col">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    {g.name}
                    <Badge variant="secondary">{typeLabel(g.type)}</Badge>
                  </CardTitle>
                  {g.description && (
                    <CardDescription className="line-clamp-2">
                      {g.description}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="mt-auto flex flex-col gap-2">
                  <p className="text-xs text-muted-foreground">
                    {[
                      g.meeting_day &&
                        (t.groups.days as Record<string, string>)[g.meeting_day],
                      g.meeting_time?.slice(0, 5),
                      g.location,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                      {t.portal.memberCount(g.member_count)}
                      {g.capacity !== null && ` / ${g.capacity}`}
                    </span>
                    {g.my_status === "member" ? (
                      <Badge>{t.portal.youAreMember}</Badge>
                    ) : g.my_status === "pending" ? (
                      <Badge variant="outline">{t.portal.requestPending}</Badge>
                    ) : (
                      <form action={joinAction}>
                        <input type="hidden" name="group_id" value={g.id} />
                        <Button type="submit" size="xs" disabled={full}>
                          {t.portal.requestToJoin}
                        </Button>
                      </form>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
