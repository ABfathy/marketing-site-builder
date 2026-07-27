"use client";

import { useReducedMotion } from "motion/react";
import type { CSSProperties, ElementType, ReactNode } from "react";

export function TextShimmer({
  children,
  as: Comp = "span",
  duration = 2.5,
  className,
}: {
  children: ReactNode;
  as?: ElementType;
  duration?: number;
  className?: string;
}) {
  const reducedMotion = useReducedMotion();
  const style = reducedMotion
    ? undefined
    : ({ animation: `dashboard-text-shimmer ${duration}s linear infinite` } satisfies CSSProperties);

  return (
    <Comp
      style={style}
      className={`dashboard-text-shimmer inline-block bg-[length:200%_100%] bg-clip-text text-transparent ${className ?? ""}`}
    >
      {children}
    </Comp>
  );
}
