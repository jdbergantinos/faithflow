"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Globe,
  House,
  HeartHandshake,
  LayoutDashboard,
  LogOut,
  MessagesSquare,
  Music4,
  Network,
  QrCode,
  Settings,
  Users,
  UsersRound,
  Wallet,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import {
  ChurchSwitcher,
  type SwitcherChurch,
} from "@/components/church-switcher";
import { t } from "@/lib/i18n";

const ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  people: Users,
  groups: UsersRound,
  discipleship: Network,
  tasks: ClipboardList,
  checkin: QrCode,
  events: CalendarDays,
  volunteers: HeartHandshake,
  worship: Music4,
  giving: Wallet,
  messaging: MessagesSquare,
  workflows: Workflow,
  reports: BarChart3,
  sermons: BookOpen,
  myChurch: House,
  platform: Globe,
  settings: Settings,
};

export interface NavItem {
  key: keyof typeof t.nav;
  href: string;
  /** Module exists in the plan but its build phase hasn't shipped yet. */
  comingSoon?: boolean;
}

export function AppSidebar({
  churches,
  activeChurchId,
  navItems,
  showSettings,
  showPlatform,
  userEmail,
}: {
  churches: SwitcherChurch[];
  activeChurchId: string;
  navItems: NavItem[];
  showSettings: boolean;
  showPlatform: boolean;
  userEmail: string;
}) {
  const pathname = usePathname();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <ChurchSwitcher churches={churches} activeChurchId={activeChurchId} />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-[11px] font-bold uppercase tracking-[.09em] text-[#5f7799]">
            Ministry
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const Icon = ICONS[item.key];
                const label = t.nav[item.key];
                return (
                  <SidebarMenuItem key={item.key}>
                    {item.comingSoon ? (
                      <SidebarMenuButton
                        disabled
                        tooltip={label}
                        className="opacity-60"
                      >
                        <Icon />
                        <span>{label}</span>
                      </SidebarMenuButton>
                    ) : (
                      <SidebarMenuButton
                        tooltip={label}
                        isActive={pathname.startsWith(item.href)}
                        className="rounded-[10px] transition-colors duration-150 data-[active=true]:bg-gradient-to-r data-[active=true]:from-[#004a94] data-[active=true]:to-[#3b82f6] data-[active=true]:font-bold data-[active=true]:text-white data-[active=true]:shadow-[0_8px_20px_-8px_rgba(0,74,148,.9)]"
                        render={<Link href={item.href} />}
                      >
                        <Icon />
                        <span>{label}</span>
                      </SidebarMenuButton>
                    )}
                    {item.comingSoon && (
                      <SidebarMenuBadge className="text-muted-foreground">
                        Soon
                      </SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          {showPlatform && (
            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip={t.nav.platform}
                isActive={pathname.startsWith("/platform")}
                render={<Link href="/platform" />}
              >
                <Globe />
                <span>{t.nav.platform}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
          {showSettings && (
            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip={t.nav.settings}
                isActive={pathname.startsWith("/settings")}
                render={<Link href="/settings" />}
              >
                <Settings />
                <span>{t.nav.settings}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
          {/* 1b user card: avatar initials + email + sign-out */}
          <SidebarMenuItem className="group-data-[collapsible=icon]:hidden">
            <div className="flex items-center gap-2 rounded-xl border border-sidebar-border bg-muted p-2.5">
              <span
                aria-hidden
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#12335c] text-xs font-bold text-[#5b9bff]"
              >
                {userEmail.slice(0, 2).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1 truncate text-[11px] text-[#5f7799]">
                {userEmail}
              </span>
              <form action="/auth/signout" method="post" className="contents">
                <button
                  type="submit"
                  aria-label={t.common.signOut}
                  className="text-[#5f7799] transition-colors duration-150 hover:text-[#5b9bff]"
                >
                  <LogOut className="size-4" />
                </button>
              </form>
            </div>
          </SidebarMenuItem>
          {/* icon-collapsed fallback keeps sign-out reachable */}
          <SidebarMenuItem className="hidden group-data-[collapsible=icon]:block">
            <form action="/auth/signout" method="post" className="contents">
              <SidebarMenuButton type="submit" tooltip={t.common.signOut}>
                <LogOut />
                <span className="truncate">{userEmail}</span>
              </SidebarMenuButton>
            </form>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
