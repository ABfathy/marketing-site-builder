"use client";

import dynamic from "next/dynamic";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

const Warp = dynamic(() => import("@paper-design/shaders-react").then((module) => module.Warp), {
  ssr: false,
  loading: () => null,
});

export function DashboardShaderBackground({ className, theme = "dark" }: { className?: string; theme?: "dark" | "light" }) {
  const reducedMotion = useReducedMotion();
  const isLight = theme === "light";
  const colors = isLight
    ? ["#e6e1d4", "#b6cfba", "#4f8b62", "#1e5539"]
    : ["#0b0f12", "#152129", "#52758a", "#9bb5c6"];

  return (
    <div className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)} aria-hidden="true">
      {reducedMotion ? null : (
        <Warp
          data-dashboard-shader="warp"
          className={cn("absolute inset-0 h-full w-full", isLight ? "opacity-50" : "opacity-35")}
          colors={colors}
          proportion={0.45}
          softness={1}
          distortion={0.25}
          swirl={0.8}
          swirlIterations={10}
          shape="checks"
          shapeScale={0.1}
          speed={0.55}
          minPixelRatio={1}
        />
      )}
      <div className={cn(
        "absolute inset-0",
        isLight
          ? "bg-[radial-gradient(circle_at_50%_0%,rgba(255,252,244,0.34),transparent_56%),linear-gradient(to_bottom,rgba(242,239,230,0.06),rgba(242,239,230,0.64))]"
          : "bg-[radial-gradient(circle_at_50%_0%,rgba(82,117,138,0.16),transparent_52%),linear-gradient(to_bottom,rgba(20,23,25,0.18),rgba(20,23,25,0.68))]",
      )} />
    </div>
  );
}
