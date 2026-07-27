"use client";

import { DashboardErrorState } from "@/components/dashboard/dashboard-state";

export default function DashboardError({ reset }: { reset: () => void }) {
  return <DashboardErrorState reset={reset} />;
}
