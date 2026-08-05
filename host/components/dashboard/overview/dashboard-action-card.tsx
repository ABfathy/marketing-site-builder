import Link from "next/link";
import { Building2, ChevronRight, ExternalLink, PanelLeft } from "lucide-react";

export function DashboardActionCard({
  href,
  label,
  description,
  icon,
  external = false,
}: {
  href: string;
  label: string;
  description: string;
  icon: "building" | "panel";
  external?: boolean;
}) {
  const content = (
    <div className="h-full rounded-[18px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] p-[18px] shadow-[var(--dashboard-shadow)] transition-[background-color,border-color,transform] duration-200 group-hover:-translate-y-0.5 group-hover:border-[var(--dashboard-border-strong)] group-hover:bg-[var(--dashboard-surface-hover)] group-active:scale-[0.98]">
      <div className="mb-7 flex items-start justify-between">
        <span className="grid size-9 place-items-center rounded-[10px] bg-[var(--dashboard-accent-soft)] text-[var(--dashboard-accent)]">
          {icon === "building" ? <Building2 size={18} aria-hidden="true" /> : <PanelLeft size={18} aria-hidden="true" />}
        </span>
        {external ? <ExternalLink size={16} aria-hidden="true" className="text-[var(--dashboard-muted)] transition-[color,transform] duration-200 group-hover:translate-x-0.5 group-hover:text-[var(--dashboard-fg)]" /> : <ChevronRight size={16} aria-hidden="true" className="text-[var(--dashboard-muted)] transition-[color,transform] duration-200 group-hover:translate-x-0.5 group-hover:text-[var(--dashboard-fg)]" />}
      </div>
      <p className="text-sm font-bold tracking-[-0.02em] text-[var(--dashboard-fg)]">{label}</p>
      <p className="mt-2 max-w-[28ch] text-xs leading-5 text-[var(--dashboard-muted-strong)]">{description}</p>
    </div>
  );

  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className="group block rounded-[18px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dashboard-ring)]">{content}</a>
  ) : (
    <Link href={href} className="group block rounded-[18px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dashboard-ring)]">{content}</Link>
  );
}
