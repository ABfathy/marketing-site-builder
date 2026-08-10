"use client";

import type { ReactNode } from "react";
import { DashboardShellProvider } from "@/components/dashboard/shell/dashboard-context";
import { DashboardShaderBackground } from "@/components/dashboard/shell/shader-background";
import { setDashboardTheme, useDashboardTheme } from "@/components/dashboard/shell/dashboard-theme";
import { DashboardThemeToggle } from "@/components/dashboard/shell/dashboard-theme-toggle";
import { AccountMenu } from "@/components/dashboard/shell/account-menu";
import { DashboardPortalProvider } from "@/components/dashboard/shell/dashboard-portal";
import { DashboardBackButton } from "@/components/dashboard/shell/dashboard-back-button";
import type { DashboardThemeMode, DashboardUser } from "@/lib/dashboard/types";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { isDashboardPageDetailPath, isEditorRoutePath } from "@/lib/dashboard/routing";

const DASHBOARD_SHELL_LAYOUT = "relative min-h-[100dvh] overflow-x-hidden bg-[var(--dashboard-bg)] font-[var(--font-manrope)] text-[var(--dashboard-fg)] antialiased transition-[background-color,color] duration-300";
const DASHBOARD_SHELL_CLASS = `dashboard-theme ${DASHBOARD_SHELL_LAYOUT}`;
const EDITOR_SHELL_CLASS = `dashboard-theme dashboard-editor-route ${DASHBOARD_SHELL_LAYOUT}`;

export function DashboardShell({ children, user, fontClassName }: { children: ReactNode; user: Pick<DashboardUser, "email" | "username">; fontClassName?: string }) {
  const theme = useDashboardTheme();
  const pathname = usePathname();
  const [signingOut, setSigningOut] = useState(false);
  const isEditorRoute = Boolean(pathname && isEditorRoutePath(pathname));
  const isPageDetailRoute = Boolean(pathname && isDashboardPageDetailPath(pathname));
  const isEditorWorkspaceRoute = isEditorRoute || isPageDetailRoute;

  function handleThemeChange(nextTheme: DashboardThemeMode) {
    setDashboardTheme(nextTheme);
  }

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.replace("/login");
    }
  }

  return (
    <DashboardShellProvider>
      <div dir="ltr" data-dashboard-theme={theme} data-editor-shell={isEditorWorkspaceRoute ? "true" : undefined} className={`${isEditorWorkspaceRoute ? EDITOR_SHELL_CLASS : DASHBOARD_SHELL_CLASS}${fontClassName ? ` ${fontClassName}` : ""}`}>
        <DashboardPortalProvider>
          {isEditorWorkspaceRoute ? null : <DashboardShaderBackground theme={theme} enabled />}
          {isEditorWorkspaceRoute ? null : <DashboardBackButton className="fixed left-5 top-5 z-30 sm:left-8 lg:left-12" />}
          {!isEditorWorkspaceRoute ? <div className="fixed right-5 top-5 z-30 flex items-center gap-2 sm:right-8 lg:right-12">
            <AccountMenu email={user.email} username={user.username} context="Dashboard workspace" onSignOut={signOut} signingOut={signingOut} />
            <DashboardThemeToggle theme={theme} onThemeChange={handleThemeChange} />
          </div> : null}
          <div className={isEditorWorkspaceRoute ? "relative flex h-[100dvh] w-full overflow-hidden" : "relative mx-auto flex min-h-[100dvh] w-full max-w-[1440px] px-5 sm:px-8 lg:px-12"}>
            <main className={isEditorWorkspaceRoute ? "flex h-full w-full flex-1" : "flex min-h-[100dvh] w-full flex-1 flex-col pt-14"}>{children}</main>
          </div>
        </DashboardPortalProvider>
      </div>
    </DashboardShellProvider>
  );
}
