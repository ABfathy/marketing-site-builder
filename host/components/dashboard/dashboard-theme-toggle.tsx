"use client";

import { useReducedMotion } from "motion/react";
import { Icon } from "@/components/ui/icon";

export type DashboardThemeMode = "dark" | "light";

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
    <button
      type="button"
      aria-label={`Switch to ${nextTheme} mode`}
      aria-pressed={theme === "light"}
      onClick={toggleTheme}
      className="grid size-10 place-items-center rounded-xl border border-[var(--dashboard-border-strong)] bg-[var(--dashboard-surface)] text-[var(--dashboard-muted-strong)] shadow-[var(--dashboard-shadow)] transition-[background-color,border-color,color,transform] duration-200 hover:border-[var(--dashboard-accent)] hover:bg-[var(--dashboard-surface-hover)] hover:text-[var(--dashboard-fg)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dashboard-ring)]"
    >
      <span className="sr-only">Dashboard theme: {theme}</span>
      <span className="transition-[transform,opacity] duration-200" aria-hidden="true">
        <Icon name={theme === "dark" ? "sun" : "moon"} size={17} />
      </span>
    </button>
  );
}
