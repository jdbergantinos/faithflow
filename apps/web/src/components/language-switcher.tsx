"use client";

import { LOCALES } from "@/lib/i18n";
import { setLocale } from "@/lib/i18n/actions";

// Persists the locale via a server action, then reloads so every server
// component re-renders in the new language. No React state — the active
// locale is passed in from the server.
export function LanguageSwitcher({ current }: { current: string }) {
  async function choose(code: string) {
    if (code === current) return;
    await setLocale(code);
    location.reload();
  }

  return (
    <div className="flex items-center gap-0.5 rounded-md border border-border p-0.5 text-xs">
      {LOCALES.map((l) => (
        <button
          key={l.code}
          type="button"
          onClick={() => choose(l.code)}
          aria-pressed={current === l.code}
          title={l.name}
          className={`rounded px-1.5 py-0.5 transition-colors ${
            current === l.code
              ? "bg-primary font-semibold text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
