import Link from "next/link";
import { Suspense } from "react";
import { Bell } from "lucide-react";
import { roleAtLeast, planIncludes, type Plan } from "@faithflow/core";
import { t } from "@/lib/i18n";
import { BottomTabBar } from "@/components/bottom-tab-bar";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguageSwitcher } from "@/components/language-switcher";
import { getLocale } from "@/lib/i18n/server";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { AppSidebar, type NavItem } from "@/components/app-sidebar";
import type { SwitcherChurch } from "@/components/church-switcher";
import { requireChurch } from "@/lib/auth";
import { isPlatformOwner } from "@/lib/platform";

// Module nav in build-phase order; everything except the dashboard is a
// placeholder until its phase ships.
const MODULE_NAV: { key: NavItem["key"]; module: string }[] = [
  { key: "people", module: "people" },
  { key: "groups", module: "groups" },
  { key: "discipleship", module: "discipleship" },
  { key: "tasks", module: "tasks" },
  { key: "checkin", module: "checkin" },
  { key: "events", module: "events" },
  { key: "volunteers", module: "volunteers" },
  { key: "worship", module: "worship" },
  { key: "giving", module: "giving" },
  { key: "messaging", module: "messaging" },
  { key: "workflows", module: "workflows" },
  { key: "sermons", module: "church_page" },
  { key: "reports", module: "reports" },
];

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { supabase, user, churchId, role } = await requireChurch();
  const locale = await getLocale();

  const [{ data: memberships }, { count: unreadCount }] = await Promise.all([
    supabase
      .from("church_memberships")
      .select("church_id, churches(id, name, plan)")
      .eq("user_id", user.id),
    // RLS scopes to the member's own notifications; 0 when not linked.
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .is("read_at", null),
  ]);

  const churches: SwitcherChurch[] = (memberships ?? [])
    .map((m) => m.churches)
    .filter((c): c is NonNullable<typeof c> => c !== null)
    .map((c) => ({ id: c.id, name: c.name, plan: c.plan }));

  const activeChurch = churches.find((c) => c.id === churchId);
  const plan = (activeChurch?.plan ?? "free") as Plan;

  // Modules whose build phase has shipped; the rest render as "Soon".
  const LIVE_MODULES = new Set([
    "people",
    "groups",
    "discipleship",
    "tasks",
    "events",
    "checkin",
    "volunteers",
    "giving",
    "messaging",
    "workflows",
    "worship",
    "church_page",
  ]);

  // Role-scoped nav: members get the portal; leaders/volunteers get the
  // slice they can actually use; staff+ see everything.
  const isStaff = roleAtLeast(role, "staff");
  const NAV_BY_ROLE: Record<string, string[]> = {
    member: [],
    volunteer: ["checkin", "tasks"],
    group_leader: ["groups", "tasks", "checkin"],
  };

  const moduleNav = MODULE_NAV.filter((m) => planIncludes(plan, m.module)).map(
    (m) => ({
      key: m.key,
      href: `/${m.key}`,
      comingSoon: !LIVE_MODULES.has(m.module),
    }),
  );

  const navItems: NavItem[] = isStaff
    ? [
        { key: "dashboard", href: "/dashboard" },
        { key: "myChurch", href: "/me" },
        ...moduleNav,
      ]
    : [
        { key: "myChurch", href: "/me" },
        ...moduleNav.filter((m) =>
          (NAV_BY_ROLE[role] ?? []).includes(m.key as string),
        ),
      ];

  return (
    <SidebarProvider>
      <AppSidebar
        churches={churches}
        activeChurchId={churchId}
        navItems={navItems}
        showSettings={roleAtLeast(role, "admin")}
        showPlatform={isPlatformOwner(user.email)}
        userEmail={user.email ?? ""}
      />
      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 h-4" />
          <span className="hidden text-sm font-medium sm:inline">
            {activeChurch?.name}
          </span>
          {isStaff && (
            <form
              action="/search"
              className="ml-auto flex max-w-xs flex-1 items-center sm:ml-4"
            >
              <input
                name="q"
                placeholder={t.common.searchPlaceholder}
                aria-label={t.common.search}
                className="h-9 w-full rounded-lg border border-input bg-card px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </form>
          )}
          <div
            className={`flex items-center gap-1.5 ${isStaff ? "" : "ml-auto"}`}
          >
            <LanguageSwitcher current={locale} />
            <ThemeToggle />
          </div>
          <Link
            href="/me?tab=notifications"
            aria-label={t.portal.notificationsTitle}
            className="relative rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Bell className="size-4" />
            {(unreadCount ?? 0) > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                {unreadCount}
              </span>
            )}
          </Link>
        </header>
        <div className="flex flex-1 flex-col gap-4 p-4 pb-24 md:p-6">
          {children}
        </div>
        <Suspense>
          <BottomTabBar />
        </Suspense>
      </SidebarInset>
    </SidebarProvider>
  );
}
