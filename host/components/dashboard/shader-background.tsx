"use client";

import { DotOrbit } from "@paper-design/shaders-react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/components/ui/utils";

export function DashboardShaderBackground({ className, theme = "dark" }: { className?: string; theme?: "dark" | "light" }) {
  const reducedMotion = useReducedMotion();
  const isLight = theme === "light";

  return (
    <div className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)} aria-hidden="true">
      <DotOrbit
        className="absolute inset-0 h-full w-full opacity-25"
        colorBack={isLight ? "#f3f6f4" : "#141719"}
        colors={isLight ? ["#c7d9d0", "#93b6a5", "#5d8e78"] : ["#344951", "#5f7a83", "#8ea8ae"]}
        size={0.34}
        sizeRange={0.14}
        spreading={0.5}
        stepsPerColor={3}
        speed={reducedMotion ? 0 : 0.035}
      />
      <div className={cn(
        "absolute inset-0",
        isLight
          ? "bg-[radial-gradient(circle_at_50%_0%,rgba(255,255,255,0.7),transparent_56%),linear-gradient(to_bottom,rgba(243,246,244,0.55),rgba(243,246,244,0.92))]"
          : "bg-[radial-gradient(circle_at_50%_0%,rgba(62,84,91,0.16),transparent_52%),linear-gradient(to_bottom,rgba(20,23,25,0.28),rgba(20,23,25,0.74))]",
      )} />
    </div>
  );
}
