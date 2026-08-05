"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { DashboardThemeMode } from "@/components/dashboard/shell/dashboard-theme-toggle";

export const THEME_STORAGE_KEY = "marketing-sites-dashboard-theme";
export const DASHBOARD_THEME_EVENT = "dashboard-theme-change";

function isDashboardThemeMode(value: string | null | undefined): value is DashboardThemeMode {
  return value === "light" || value === "dark";
}

function readStoredTheme(): DashboardThemeMode | null {
  try {
    const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isDashboardThemeMode(storedTheme) ? storedTheme : null;
  } catch {
    return null;
  }
}

function getDashboardTheme(): DashboardThemeMode {
  return (
    readStoredTheme() ??
    (isDashboardThemeMode(document.documentElement.dataset.dashboardTheme)
      ? document.documentElement.dataset.dashboardTheme
      : "dark")
  );
}

function getServerDashboardTheme(): DashboardThemeMode {
  return "dark";
}

export function applyDashboardTheme(theme: DashboardThemeMode) {
  document.documentElement.dataset.dashboardTheme = theme;
  document.body.dataset.dashboardTheme = theme;
}

function clearDashboardTheme() {
  delete document.documentElement.dataset.dashboardTheme;
  delete document.body.dataset.dashboardTheme;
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
  const theme = useSyncExternalStore(
    subscribeToDashboardTheme,
    getDashboardTheme,
    getServerDashboardTheme,
  );

  useEffect(() => {
    applyDashboardTheme(theme);
  }, [theme]);

  useEffect(() => clearDashboardTheme, []);

  return theme;
}
