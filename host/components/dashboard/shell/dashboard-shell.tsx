"use client";

import type { ReactNode } from "react";
import { DashboardShellProvider } from "@/components/dashboard/shell/dashboard-context";
import { DashboardShaderBackground } from "@/components/dashboard/shell/shader-background";
import { applyDashboardTheme, DASHBOARD_THEME_EVENT, THEME_STORAGE_KEY, useDashboardTheme } from "@/components/dashboard/shell/dashboard-theme";
import { DashboardThemeToggle } from "@/components/dashboard/shell/dashboard-theme-toggle";
import { AccountMenu } from "@/components/dashboard/shell/account-menu";
import type { DashboardThemeMode, DashboardUser } from "@/lib/dashboard/types";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { isEditorRoutePath } from "@/lib/dashboard/routing";

const DASHBOARD_SHELL_LAYOUT = "relative min-h-[100dvh] overflow-x-hidden bg-[var(--dashboard-bg)] font-[var(--font-manrope)] text-[var(--dashboard-fg)] antialiased transition-[background-color,color] duration-300";
const DASHBOARD_SHELL_CLASS = `dashboard-theme ${DASHBOARD_SHELL_LAYOUT}`;
const EDITOR_SHELL_CLASS = `dashboard-theme dashboard-editor-route ${DASHBOARD_SHELL_LAYOUT}`;

export function DashboardShell({ children, user }: { children: ReactNode; user: Pick<DashboardUser, "email" | "username"> }) {
  const theme = useDashboardTheme();
  const router = useRouter();
  const pathname = usePathname();
  const [signingOut, setSigningOut] = useState(false);
  const isEditorRoute = Boolean(pathname && isEditorRoutePath(pathname));

  function handleThemeChange(nextTheme: DashboardThemeMode) {
    applyDashboardTheme(nextTheme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Theme still applies for the current session when storage is unavailable.
    }
    window.dispatchEvent(new Event(DASHBOARD_THEME_EVENT));
  }

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <DashboardShellProvider>
      <div dir="ltr" data-dashboard-theme={theme} data-editor-shell={isEditorRoute ? "true" : undefined} className={isEditorRoute ? EDITOR_SHELL_CLASS : DASHBOARD_SHELL_CLASS}>
        {isEditorRoute ? null : <DashboardShaderBackground theme={theme} />}
        {isEditorRoute ? null : <div className="fixed right-5 top-5 z-30 flex items-center gap-2 sm:right-8 lg:right-12">
          <AccountMenu email={user.email} username={user.username} context="Dashboard workspace" onSignOut={signOut} signingOut={signingOut} />
          <DashboardThemeToggle theme={theme} onThemeChange={handleThemeChange} />
        </div>}
        <div className={isEditorRoute ? "relative flex h-[100dvh] w-full overflow-hidden" : "relative mx-auto flex min-h-[100dvh] w-full max-w-[1440px] px-5 sm:px-8 lg:px-12"}>
          <main className={isEditorRoute ? "flex h-full w-full flex-1" : "flex min-h-[100dvh] w-full flex-1 flex-col"}>{children}</main>
        </div>
      </div>
    </DashboardShellProvider>
  );
}
