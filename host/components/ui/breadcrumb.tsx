import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type BreadcrumbItem = { label: string; href?: string };

export function Breadcrumb({ items, className }: { items: BreadcrumbItem[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={cn("flex items-center gap-2 text-xs text-[var(--dashboard-muted)]", className)}>
      {items.map((item, index) => (
        <span className="flex items-center gap-2" key={`${item.label}-${index}`}>
          {index > 0 ? <ArrowRight size={12} aria-hidden="true" className="text-[var(--dashboard-muted)]" /> : null}
          {item.href ? (
            <Link className="transition-colors hover:text-[var(--dashboard-fg)]" href={item.href}>{item.label}</Link>
          ) : (
            <span className="text-[var(--dashboard-muted-strong)]">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
