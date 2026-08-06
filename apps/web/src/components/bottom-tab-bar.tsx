"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Bell,
  CalendarDays,
  Church,
  LayoutDashboard,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { t } from "@/lib/i18n";

interface TabItem {
  key: keyof typeof t.mobileNav;
  href: string;
  icon: LucideIcon;
  isActive: (pathname: string, tab: string | null) => boolean;
}

// Design handoff 2a bottom tab bar, mapped onto routes that exist for
// every role (the mock's "Grow"/"Sermons" have no member destination yet).
const ITEMS: TabItem[] = [
  {
    key: "home",
    href: "/dashboard",
    icon: LayoutDashboard,
    isActive: (p) => p.startsWith("/dashboard"),
  },
  {
    key: "church",
    href: "/me",
    icon: Church,
    isActive: (p, tab) =>
      p.startsWith("/me") &&
      !["groups", "schedule", "notifications"].includes(tab ?? ""),
  },
  {
    key: "groups",
    href: "/me?tab=groups",
    icon: UsersRound,
    isActive: (p, tab) => p.startsWith("/me") && tab === "groups",
  },
  {
    key: "schedule",
    href: "/me?tab=schedule",
    icon: CalendarDays,
    isActive: (p, tab) => p.startsWith("/me") && tab === "schedule",
  },
  {
    key: "alerts",
    href: "/me?tab=notifications",
    icon: Bell,
    isActive: (p, tab) => p.startsWith("/me") && tab === "notifications",
  },
];

export function BottomTabBar() {
  const pathname = usePathname();
  const tab = useSearchParams().get("tab");

  return (
    <nav
      aria-label={t.portal.title}
      className="fixed inset-x-0 bottom-0 z-40 flex items-stretch justify-around border-t border-border bg-card px-3 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 md:hidden"
    >
      {ITEMS.map(({ key, href, icon: Icon, isActive }) => {
        const active = isActive(pathname, tab);
        return (
          <Link
            key={key}
            href={href}
            className={`flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 text-[10px] transition-colors duration-150 ${
              active ? "font-bold text-[#5b9bff]" : "text-[#435a78]"
            }`}
          >
            <Icon
              className="size-[22px]"
              fill={active ? "currentColor" : "none"}
              aria-hidden
            />
            {t.mobileNav[key]}
          </Link>
        );
      })}
    </nav>
  );
}
