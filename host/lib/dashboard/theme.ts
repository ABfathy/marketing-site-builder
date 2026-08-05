import type { DashboardThemeMode } from "@/lib/dashboard/types";

export const DASHBOARD_THEME_STORAGE_KEY = "marketing-sites-dashboard-theme";

export function isDashboardThemeMode(value: string | null | undefined): value is DashboardThemeMode {
  return value === "light" || value === "dark";
}
