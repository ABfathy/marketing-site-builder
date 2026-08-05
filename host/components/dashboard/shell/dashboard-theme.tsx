"use client";

import { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import type { DashboardThemeMode } from "@/lib/dashboard/types";
import { DASHBOARD_THEME_STORAGE_KEY, isDashboardThemeMode } from "@/lib/dashboard/theme";

export const THEME_STORAGE_KEY = DASHBOARD_THEME_STORAGE_KEY;
export const DASHBOARD_THEME_EVENT = "dashboard-theme-change";
const DashboardThemeInitialContext = createContext<DashboardThemeMode>("dark");

export function DashboardThemeProvider({ initialTheme, children }: { initialTheme: DashboardThemeMode; children: ReactNode }) {
  return <DashboardThemeInitialContext.Provider value={initialTheme}>{children}</DashboardThemeInitialContext.Provider>;
}

function readStoredTheme(): DashboardThemeMode | null {
  try {
    const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isDashboardThemeMode(storedTheme) ? storedTheme : null;
  } catch {
    return null;
  }
}

function getDashboardTheme(fallbackTheme: DashboardThemeMode): DashboardThemeMode {
  return (
    readStoredTheme() ??
    (isDashboardThemeMode(document.documentElement.dataset.dashboardTheme)
      ? document.documentElement.dataset.dashboardTheme
      : fallbackTheme)
  );
}

export function applyDashboardTheme(theme: DashboardThemeMode) {
  document.documentElement.dataset.dashboardTheme = theme;
  document.body.dataset.dashboardTheme = theme;
  try {
    document.cookie = `${DASHBOARD_THEME_STORAGE_KEY}=${theme}; Path=/; Max-Age=31536000; SameSite=Lax`;
  } catch {
    // Theme application still succeeds when cookies are unavailable.
  }
}

export function setDashboardTheme(theme: DashboardThemeMode) {
  applyDashboardTheme(theme);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // The active document still updates when storage is unavailable.
  }
  window.dispatchEvent(new Event(DASHBOARD_THEME_EVENT));
}

function subscribeToDashboardTheme(onStoreChange: () => void) {
  const handleStorageChange = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY) onStoreChange();
  };

  window.addEventListener(DASHBOARD_THEME_EVENT, onStoreChange);
  window.addEventListener("storage", handleStorageChange);
  return () => {
    window.removeEventListener(DASHBOARD_THEME_EVENT, onStoreChange);
    window.removeEventListener("storage", handleStorageChange);
  };
}

export function useDashboardTheme() {
  const initialTheme = useContext(DashboardThemeInitialContext);
  const getClientDashboardTheme = useCallback(() => getDashboardTheme(initialTheme), [initialTheme]);
  const getServerDashboardTheme = useCallback(() => initialTheme, [initialTheme]);
  const theme = useSyncExternalStore(
    subscribeToDashboardTheme,
    getClientDashboardTheme,
    getServerDashboardTheme,
  );

  useEffect(() => {
    applyDashboardTheme(theme);
  }, [theme]);

  return theme;
}
