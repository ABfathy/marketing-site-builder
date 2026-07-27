"use client";

import { DashboardErrorState } from "@/components/dashboard/dashboard-state";

export default function GlobalError({ reset }: { reset: () => void }) {
  return <DashboardErrorState reset={reset} standalone />;
}
