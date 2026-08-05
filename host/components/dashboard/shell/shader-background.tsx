"use client";

import dynamic from "next/dynamic";
import { useReducedMotion } from "motion/react";
import { Component, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const Warp = dynamic(() => import("@paper-design/shaders-react").then((module) => module.Warp), {
  ssr: false,
  loading: () => null,
});

class ShaderErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

export function DashboardShaderBackground({ className, theme = "dark", enabled = true }: { className?: string; theme?: "dark" | "light"; enabled?: boolean }) {
  const reducedMotion = useReducedMotion();
  const [shaderReady, setShaderReady] = useState(false);
  const liveShaderRef = useRef<HTMLDivElement>(null);
  const isLight = theme === "light";
  const colors = isLight
    ? ["#e6e1d4", "#b6cfba", "#4f8b62", "#1e5539"]
    : ["#0b0f12", "#152129", "#52758a", "#9bb5c6"];
  const shaderCanRun = enabled && !reducedMotion;

  useEffect(() => {
    if (!shaderCanRun) return;

    const liveShader = liveShaderRef.current;
    if (!liveShader) return;

    const observer = new MutationObserver(() => {
      if (!liveShader.querySelector("[data-paper-shader]")) return;
      setShaderReady(true);
      observer.disconnect();
    });

    observer.observe(liveShader, {
      attributes: true,
      childList: true,
      subtree: true,
      attributeFilter: ["data-paper-shader"],
    });
    const checkExistingShader = window.requestAnimationFrame(() => {
      if (!liveShader.querySelector("[data-paper-shader]")) return;
      setShaderReady(true);
      observer.disconnect();
    });

    return () => {
      window.cancelAnimationFrame(checkExistingShader);
      observer.disconnect();
    };
  }, [shaderCanRun]);

  return (
    <div
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
      data-dashboard-shader-ready={shaderCanRun && shaderReady ? "true" : undefined}
      aria-hidden="true"
    >
      {enabled ? (
        <>
          <div className="dashboard-shader-fallback dashboard-shader-fallback-dark" />
          <div className="dashboard-shader-fallback dashboard-shader-fallback-light" />
        </>
      ) : null}
      {!shaderCanRun ? null : (
        <div ref={liveShaderRef} className="dashboard-shader-live absolute inset-0 h-full w-full">
          <ShaderErrorBoundary>
            <Warp
              data-dashboard-shader="warp"
              className="absolute inset-0 h-full w-full"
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
          </ShaderErrorBoundary>
        </div>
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
