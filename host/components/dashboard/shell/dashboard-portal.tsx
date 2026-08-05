"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

const DashboardPortalContext = createContext<HTMLElement | null>(null);

export function DashboardPortalProvider({ children }: { children: ReactNode }) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);

  return (
    <DashboardPortalContext.Provider value={container}>
      <div ref={setContainer} data-dashboard-portal-host className="contents">
        {children}
      </div>
    </DashboardPortalContext.Provider>
  );
}

export function useDashboardPortalContainer() {
  return useContext(DashboardPortalContext);
}
