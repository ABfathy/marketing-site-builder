import type { HTMLAttributes } from "react";
import { cn } from "./utils";

export function Avatar({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "inline-flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--dashboard-border-strong)] bg-[var(--dashboard-surface-soft)] text-xs font-semibold text-[var(--dashboard-muted-strong)]",
        className,
      )}
      {...props}
    />
  );
}
