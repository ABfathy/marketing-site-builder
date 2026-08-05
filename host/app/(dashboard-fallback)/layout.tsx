import type { Metadata } from "next";
import type { ReactNode } from "react";
import { dashboardFontClassName, dashboardFontVariables } from "@/app/fonts/dashboard";

export const metadata: Metadata = {
  title: "Page not found · Marketing Site Builder",
  robots: { index: false, follow: false },
};

export default function DashboardFallbackLayout({ children }: { children: ReactNode }) {
  return <div className={`${dashboardFontVariables} ${dashboardFontClassName}`}>{children}</div>;
}
