import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Alert({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      role="alert"
      className={cn(
        "rounded-2xl border border-[var(--dashboard-border)] bg-[var(--dashboard-surface-soft)] p-4 text-sm text-[var(--dashboard-muted-strong)]",
        className,
      )}
      {...props}
    />
  );
}
