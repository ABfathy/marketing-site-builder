import { cookies } from "next/headers";
import { DashboardNotFoundState } from "@/components/dashboard/shell/dashboard-state";
import { DashboardThemeProvider } from "@/components/dashboard/shell/dashboard-theme";
import { DASHBOARD_THEME_STORAGE_KEY, isDashboardThemeMode } from "@/lib/dashboard/theme";

export async function DashboardNotFoundBoundary({ standalone = false }: { standalone?: boolean }) {
  const storedTheme = (await cookies()).get(DASHBOARD_THEME_STORAGE_KEY)?.value;
  const initialTheme = isDashboardThemeMode(storedTheme) ? storedTheme : "dark";

  return (
    <DashboardThemeProvider initialTheme={initialTheme}>
      <DashboardNotFoundState standalone={standalone} />
    </DashboardThemeProvider>
  );
}
