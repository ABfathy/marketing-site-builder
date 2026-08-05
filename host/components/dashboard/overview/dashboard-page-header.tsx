import { TextReveal } from "@/components/motion/text-reveal";

export function DashboardPageHeader({
  title,
  description,
  count,
  countLabel = "items",
}: {
  title: string;
  description?: string;
  count?: number;
  countLabel?: string;
}) {
  return (
    <div className="flex flex-col gap-5 border-b border-[var(--dashboard-border)] pb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <TextReveal as="h1" text={title} className="text-balance text-3xl font-bold tracking-[-0.045em] text-[var(--dashboard-fg)] sm:text-4xl" />
        {description ? <TextReveal as="p" text={description} delay={0.18} className="mt-3 max-w-xl text-pretty text-sm leading-6 text-[var(--dashboard-muted-strong)]" /> : null}
      </div>
      {typeof count === "number" ? <div className="shrink-0 text-left sm:text-right"><p className="font-[var(--font-dm-mono)] text-3xl font-medium tabular-nums text-[var(--dashboard-fg)]">{count}</p><p className="text-[10px] uppercase tracking-[0.18em] text-[var(--dashboard-muted-strong)]">{countLabel}</p></div> : null}
    </div>
  );
}
