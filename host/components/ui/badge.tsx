import type { HTMLAttributes } from "react";
import { cn } from "./utils";

export function Badge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex min-h-6 items-center gap-1.5 rounded-full border border-[var(--dashboard-border)] bg-[var(--dashboard-surface-soft)] px-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--dashboard-muted-strong)]",
        className,
      )}
      {...props}
    />
  );
}
