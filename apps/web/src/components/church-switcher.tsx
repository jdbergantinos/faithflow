"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Church, Plus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { createClient } from "@/lib/supabase/client";
import { t } from "@/lib/i18n";

export interface SwitcherChurch {
  id: string;
  name: string;
  plan: string;
}

export function ChurchSwitcher({
  churches,
  activeChurchId,
}: {
  churches: SwitcherChurch[];
  activeChurchId: string;
}) {
  const [switching, setSwitching] = React.useState(false);
  const active = churches.find((c) => c.id === activeChurchId);

  async function switchTo(churchId: string) {
    if (churchId === activeChurchId || switching) return;
    setSwitching(true);
    const supabase = createClient();
    const { error } = await supabase.rpc("set_active_church", {
      p_church_id: churchId,
    });
    if (!error) {
      // New church_id claim only lands on a fresh access token.
      await supabase.auth.refreshSession();
      window.location.assign("/dashboard");
      return;
    }
    setSwitching(false);
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                className="data-[popup-open]:bg-sidebar-accent"
              />
            }
          >
            <div className="flex size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
              <Church className="size-4" />
            </div>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">
                {active?.name ?? t.common.appName}
              </span>
              <span className="truncate text-xs capitalize text-muted-foreground">
                {active?.plan}
              </span>
            </div>
            <ChevronsUpDown className="ml-auto size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--anchor-width) min-w-56"
            align="start"
          >
            <DropdownMenuLabel>{t.switcher.switchChurch}</DropdownMenuLabel>
            {churches.map((church) => (
              <DropdownMenuItem
                key={church.id}
                disabled={switching}
                onClick={() => switchTo(church.id)}
              >
                <span className="truncate">{church.name}</span>
                {church.id === activeChurchId && (
                  <Check className="ml-auto size-4" />
                )}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => window.location.assign("/onboarding?new=1")}
            >
              <Plus className="size-4" />
              {t.switcher.createChurch}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
