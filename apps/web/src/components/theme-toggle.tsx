"use client";

import { Moon, Sun } from "lucide-react";
import { t } from "@/lib/i18n";

// No React state: the icon is driven purely by the `.dark` class via the
// Tailwind `dark:` variant, so there's nothing to hydrate or sync.
export function ThemeToggle() {
  function toggle() {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      /* storage may be unavailable (private mode) — toggle still applies */
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={t.common.toggleTheme}
      className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      <Sun className="hidden size-4 dark:block" />
      <Moon className="block size-4 dark:hidden" />
    </button>
  );
}
