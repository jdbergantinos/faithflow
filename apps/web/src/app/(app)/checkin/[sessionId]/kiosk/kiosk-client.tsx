"use client";

import * as React from "react";
import { CloudOff, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/client";
import { t } from "@/lib/i18n";

interface SearchResult {
  id: string;
  first_name: string;
  last_name: string;
  birthdate: string | null;
  member_status: string;
}

interface QueuedCheckin {
  clientUuid: string;
  sessionId: string;
  personId: string;
  personName: string;
}

interface Confirmation {
  personName: string;
  securityCode: string | null;
  already: boolean;
  pending: boolean; // queued offline, not yet synced
}

const QUEUE_KEY = "faithflow.checkin.queue";

// The queue and online status live outside React (localStorage + browser
// events) and are read via useSyncExternalStore.
const queueListeners = new Set<() => void>();

function loadQueue(): QueuedCheckin[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function saveQueue(queue: QueuedCheckin[]) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  queueListeners.forEach((notify) => notify());
}

function subscribeQueue(notify: () => void) {
  queueListeners.add(notify);
  return () => void queueListeners.delete(notify);
}

function subscribeOnline(notify: () => void) {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
}

export function KioskClient({
  sessionId,
  sessionName,
}: {
  sessionId: string;
  sessionName: string;
}) {
  const supabase = React.useMemo(() => createClient(), []);
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<SearchResult[]>([]);
  const [searching, setSearching] = React.useState(false);
  const [confirmation, setConfirmation] = React.useState<Confirmation | null>(
    null,
  );
  const online = React.useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
  const queueSize = React.useSyncExternalStore(
    subscribeQueue,
    () => loadQueue().length,
    () => 0,
  );

  // --- offline queue ---------------------------------------------------

  const flushQueue = React.useCallback(async () => {
    const queue = loadQueue();
    if (queue.length === 0) return;
    const remaining: QueuedCheckin[] = [];
    for (const item of queue) {
      const { error } = await supabase.rpc("checkin_person", {
        p_session_id: item.sessionId,
        p_person_id: item.personId,
        p_client_uuid: item.clientUuid,
      });
      // keep only items that failed for transient reasons
      if (error && error.message.includes("fetch")) remaining.push(item);
    }
    saveQueue(remaining);
  }, [supabase]);

  React.useEffect(() => {
    if (online) void flushQueue();
  }, [online, flushQueue]);

  // --- search ----------------------------------------------------------

  React.useEffect(() => {
    const q = query.trim();
    const handle = setTimeout(
      async () => {
        if (q.length < 2) {
          setResults([]);
          return;
        }
        setSearching(true);
        const { data } = await supabase.rpc("search_checkin_people", {
          p_query: q,
        });
        setResults(data ?? []);
        setSearching(false);
      },
      q.length < 2 ? 0 : 300,
    );
    return () => clearTimeout(handle);
  }, [query, supabase]);

  // --- check-in --------------------------------------------------------

  async function checkIn(person: SearchResult) {
    const clientUuid = crypto.randomUUID();
    const personName = `${person.first_name} ${person.last_name}`;

    const finish = (c: Confirmation) => {
      setConfirmation(c);
      setQuery("");
      setResults([]);
    };

    if (!navigator.onLine) {
      const queue = loadQueue();
      queue.push({ clientUuid, sessionId, personId: person.id, personName });
      saveQueue(queue);
      finish({ personName, securityCode: null, already: false, pending: true });
      return;
    }

    const { data, error } = await supabase.rpc("checkin_person", {
      p_session_id: sessionId,
      p_person_id: person.id,
      p_client_uuid: clientUuid,
    });

    if (error) {
      // network hiccup mid-request → queue it; RPC is idempotent on retry
      const queue = loadQueue();
      queue.push({ clientUuid, sessionId, personId: person.id, personName });
      saveQueue(queue);
      finish({ personName, securityCode: null, already: false, pending: true });
      return;
    }

    const row = data?.[0];
    finish({
      personName,
      securityCode: row?.security_code ?? null,
      already: row?.already ?? false,
      pending: false,
    });
  }

  // --- render ----------------------------------------------------------

  return (
    <div className="mx-auto flex min-h-[70svh] w-full max-w-xl flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{sessionName}</h1>
        <div className="flex items-center gap-2">
          {queueSize > 0 && (
            <Badge variant="secondary">{t.checkin.queued(queueSize)}</Badge>
          )}
          {!online && (
            <Badge variant="outline" className="gap-1">
              <CloudOff className="size-3" /> Offline
            </Badge>
          )}
        </div>
      </div>

      {!online && (
        <p className="rounded-md border border-dashed p-3 text-center text-sm text-muted-foreground">
          {t.checkin.offline}
        </p>
      )}

      {confirmation ? (
        <div className="flex flex-col items-center gap-4 rounded-lg border bg-background p-8 text-center">
          <p className="text-lg">
            {confirmation.already
              ? t.checkin.alreadyCheckedIn
              : t.checkin.checkedIn}
          </p>
          <p className="text-3xl font-semibold">{confirmation.personName}</p>
          {confirmation.securityCode && (
            <div className="flex flex-col items-center gap-1">
              <p className="text-sm text-muted-foreground">
                {t.checkin.securityCode}
              </p>
              <p className="text-5xl font-bold tracking-widest">
                {confirmation.securityCode}
              </p>
            </div>
          )}
          <div className="flex gap-2">
            {confirmation.securityCode && (
              <Button variant="outline" onClick={() => window.print()}>
                {t.checkin.printLabel}
              </Button>
            )}
            <Button onClick={() => setConfirmation(null)}>
              {t.checkin.done}
            </Button>
          </div>

          {/* 62mm label — the only thing visible when printing */}
          <div className="print-label hidden">
            <div>
              <p className="label-name">{confirmation.personName}</p>
              {confirmation.securityCode && (
                <p className="label-code">{confirmation.securityCode}</p>
              )}
              <p className="label-session">{sessionName}</p>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.checkin.kioskSearch}
              className="h-14 pl-10 text-lg"
              autoFocus
            />
          </div>
          <p className="text-center text-sm text-muted-foreground">
            {t.checkin.kioskHint}
          </p>

          <ul className="flex flex-col gap-2">
            {results.map((p) => (
              <li key={p.id}>
                <button
                  onClick={() => checkIn(p)}
                  className="flex w-full items-center justify-between rounded-lg border bg-background p-4 text-left hover:bg-muted"
                >
                  <span className="text-lg">
                    {p.first_name} {p.last_name}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {t.checkin.checkIn} →
                  </span>
                </button>
              </li>
            ))}
            {query.trim().length >= 2 && !searching && results.length === 0 && (
              <li className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                {t.checkin.noResults}
              </li>
            )}
          </ul>
        </>
      )}

      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .print-label,
          .print-label * {
            visibility: visible;
          }
          .print-label {
            display: block !important;
            position: fixed;
            inset: 0;
            width: 62mm;
            padding: 4mm;
          }
          .label-name {
            font-size: 16pt;
            font-weight: 700;
          }
          .label-code {
            font-size: 28pt;
            font-weight: 800;
            letter-spacing: 0.2em;
          }
          .label-session {
            font-size: 9pt;
          }
        }
      `}</style>
    </div>
  );
}
