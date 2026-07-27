"use client";

import { DotOrbit } from "@paper-design/shaders-react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/components/ui/utils";

export function DashboardShaderBackground({ className }: { className?: string }) {
  const reducedMotion = useReducedMotion();

  return (
    <div className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)} aria-hidden="true">
      <DotOrbit
        className="absolute inset-0 h-full w-full opacity-45"
        colorBack="#141719"
        colors={["#263238", "#36464d", "#566a72"]}
        size={0.42}
        sizeRange={0.28}
        spreading={0.72}
        stepsPerColor={2}
        speed={reducedMotion ? 0 : 0.08}
      />
      <div className="absolute inset-0 bg-[#141719]/75" />
    </div>
  );
}
