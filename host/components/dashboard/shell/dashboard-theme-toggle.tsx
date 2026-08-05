"use client";

import { useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/button";
import type { DashboardThemeMode } from "@/lib/dashboard/types";
import { Moon, Sun } from "lucide-react";

const RECT_FROM = "inset(0 0 100% 100%)";

export function DashboardThemeToggle({
  theme,
  onThemeChange,
}: {
  theme: DashboardThemeMode;
  onThemeChange: (theme: DashboardThemeMode) => void;
}) {
  const reducedMotion = useReducedMotion();
  const nextTheme = theme === "dark" ? "light" : "dark";

  function toggleTheme() {
    if (reducedMotion || !("startViewTransition" in document)) {
      onThemeChange(nextTheme);
      return;
    }

    const root = document.documentElement;
    root.style.setProperty("--dashboard-vt-from", RECT_FROM);
    root.dataset.dashboardVt = "rect";
    const transition = (
      document as Document & {
        startViewTransition(callback: () => void): { finished: Promise<void> };
      }
    ).startViewTransition(() => onThemeChange(nextTheme));
    transition.finished.finally(() => {
      delete root.dataset.dashboardVt;
    });
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="icon-lg"
      aria-label={`Switch to ${nextTheme} mode`}
      aria-pressed={theme === "light"}
      onClick={toggleTheme}
      className="grid size-10 place-items-center rounded-xl border border-[var(--dashboard-border-strong)] bg-[var(--dashboard-surface)] text-[var(--dashboard-muted-strong)] shadow-[var(--dashboard-shadow)] transition-[background-color,border-color,color,transform] duration-200 hover:border-[var(--dashboard-accent)] hover:bg-[var(--dashboard-surface-hover)] hover:text-[var(--dashboard-fg)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dashboard-ring)]"
    >
      <span className="sr-only">Dashboard theme: {theme}</span>
      <span className="transition-[transform,opacity] duration-200" aria-hidden="true">
        {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
      </span>
    </Button>
  );
}
