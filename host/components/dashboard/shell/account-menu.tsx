"use client";

import { LogOut } from "lucide-react";
import { DashboardAvatar } from "@/components/dashboard/shell/dashboard-avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type AccountMenuProps = {
  email: string;
  username?: string;
  context?: string;
  onSignOut: () => void | Promise<void>;
  signingOut?: boolean;
};

export function AccountMenu({ email, username, context = "Dashboard workspace", onSignOut, signingOut = false }: AccountMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          disabled={signingOut}
          aria-label={`Open account menu for ${email}`}
          className="size-10 rounded-full p-0 hover:bg-[var(--dashboard-surface-hover)]"
        >
          <DashboardAvatar identity={email} size={40} className="rounded-full shadow-[var(--dashboard-shadow)]" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-normal">
          <span className="block truncate font-medium text-foreground">{username || "Account"}</span>
          <span className="mt-1 block truncate text-xs text-muted-foreground">{email}</span>
          <span className="mt-2 block text-[11px] text-muted-foreground">{context}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" disabled={signingOut} onSelect={() => void onSignOut()}>
          <LogOut aria-hidden="true" />
          {signingOut ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
