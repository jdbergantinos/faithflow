"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";

export interface DirectoryPerson {
  person_id: string;
  first_name: string;
  nickname: string | null;
  last_name: string;
  email: string | null;
  phone: string | null;
}

export function DirectorySearch({ people }: { people: DirectoryPerson[] }) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return people;
    return people.filter((p) =>
      `${p.first_name} ${p.nickname ?? ""} ${p.last_name}`
        .toLowerCase()
        .includes(q),
    );
  }, [people, query]);

  return (
    <div className="flex flex-col gap-4">
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t.portal.searchDirectory}
        className="max-w-xs"
      />

      {filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.portal.noDirectory}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {filtered.map((p) => (
            <li
              key={p.person_id}
              className="flex items-center gap-3 rounded-lg border p-3"
            >
              <span
                aria-hidden
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
              >
                {p.first_name[0]}
                {p.last_name[0]}
              </span>
              <span className="min-w-0 text-sm">
                <span className="block truncate font-medium">
                  {p.first_name}
                  {p.nickname ? ` “${p.nickname}”` : ""} {p.last_name}
                </span>
                {p.email && (
                  <a
                    href={`mailto:${p.email}`}
                    className="block truncate text-xs text-muted-foreground underline-offset-4 hover:underline"
                  >
                    {p.email}
                  </a>
                )}
                {p.phone && (
                  <a
                    href={`tel:${p.phone}`}
                    className="block truncate text-xs text-muted-foreground underline-offset-4 hover:underline"
                  >
                    {p.phone}
                  </a>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
