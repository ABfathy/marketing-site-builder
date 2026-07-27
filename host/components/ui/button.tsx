import type { ButtonHTMLAttributes } from "react";
import { cn } from "./utils";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
};

export function Button({ className, variant = "primary", ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-[background-color,border-color,color,transform] duration-200 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dashboard-ring)] disabled:pointer-events-none disabled:opacity-50",
        variant === "primary" && "bg-[var(--dashboard-accent)] text-[var(--dashboard-accent-ink)] hover:bg-[var(--dashboard-accent-strong)]",
        variant === "secondary" && "border border-[var(--dashboard-border-strong)] bg-[var(--dashboard-surface)] text-[var(--dashboard-fg)] hover:bg-[var(--dashboard-surface-soft)]",
        variant === "ghost" && "text-[var(--dashboard-muted-strong)] hover:bg-[var(--dashboard-surface-soft)] hover:text-[var(--dashboard-fg)]",
        className,
      )}
      {...props}
    />
  );
}
