"use client";

import { createContext, useContext } from "react";
import type { ReactNode } from "react";

const DashboardShellContext = createContext(false);

export function DashboardShellProvider({ children }: { children: ReactNode }) {
  return <DashboardShellContext.Provider value={true}>{children}</DashboardShellContext.Provider>;
}

export function useInsideDashboardShell(): boolean {
  return useContext(DashboardShellContext);
}
