import { FileText, Layers3, PanelRight, Save } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

function InspectorField({ width = "w-24" }: { width?: string }) {
  return (
    <div className="space-y-2 rounded-xl bg-[var(--dashboard-surface-soft)] p-3">
      <Skeleton className={`h-3 ${width}`} />
      <Skeleton className="h-9 w-full rounded-lg" />
    </div>
  );
}

export function EditorLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Opening page editor"
      role="status"
      data-editor-loading
      className="flex h-[100dvh] min-h-0 w-full flex-col overflow-hidden bg-[var(--dashboard-bg)] text-[var(--dashboard-fg)]"
    >
      <span className="sr-only">Opening page editor…</span>
      <header className="flex min-h-[76px] shrink-0 items-center justify-between gap-5 border-b border-[var(--dashboard-border)] bg-[color-mix(in_srgb,var(--dashboard-surface)_90%,transparent)] px-5 shadow-[0_14px_36px_rgba(0,0,0,.14)] backdrop-blur-lg sm:px-7">
        <div className="flex min-w-0 items-center gap-3">
          <Skeleton className="h-10 w-16 rounded-[10px]" />
          <span className="h-7 w-px bg-[var(--dashboard-border)]" aria-hidden="true" />
          <span className="grid size-[34px] shrink-0 place-items-center rounded-[11px] bg-[var(--dashboard-accent-soft)] text-[var(--dashboard-accent)]">
            <Layers3 size={17} aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-2">
            <Skeleton className="h-4 w-44 max-w-[30vw]" />
            <Skeleton className="h-2.5 w-28" />
          </div>
        </div>
        <div className="hidden items-center gap-2 sm:flex">
          <Skeleton className="h-10 w-28 rounded-[10px]" />
          <Skeleton className="h-10 w-20 rounded-[10px]" />
          <span className="grid size-10 place-items-center rounded-[10px] bg-[var(--dashboard-action)] text-[var(--dashboard-action-ink)] opacity-65">
            <Save size={15} aria-hidden="true" />
          </span>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 min-[1180px]:grid-cols-[250px_minmax(0,1fr)_360px]">
        <aside className="hidden min-h-0 border-r border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] p-4 min-[1180px]:block" aria-hidden="true">
          <div className="flex items-center gap-3 border-b border-[var(--dashboard-border)] pb-4">
            <span className="grid size-[34px] place-items-center rounded-[11px] bg-[var(--dashboard-accent-soft)] text-[var(--dashboard-accent)]"><Layers3 size={16} /></span>
            <div className="space-y-2"><Skeleton className="h-3 w-16" /><Skeleton className="h-4 w-24" /></div>
          </div>
          <div className="mt-4 space-y-2">
            {["w-36", "w-28", "w-32", "w-24", "w-36"].map((width, index) => (
              <div key={index} className="flex h-12 items-center gap-3 rounded-xl bg-[var(--dashboard-surface-soft)] px-3">
                <Skeleton className="size-7 shrink-0 rounded-lg" /><Skeleton className={`h-3 ${width}`} />
              </div>
            ))}
          </div>
        </aside>

        <main className="flex min-h-0 min-w-0 flex-col bg-[var(--dashboard-surface-soft)] p-3 sm:p-5" aria-hidden="true">
          <div className="mx-auto flex h-full w-full max-w-[1180px] flex-col overflow-hidden rounded-[18px] bg-[var(--dashboard-surface)] shadow-[0_24px_70px_rgba(0,0,0,.18)]">
            <div className="flex min-h-14 items-center justify-between border-b border-[var(--dashboard-border)] px-4">
              <div className="flex items-center gap-2"><FileText size={15} className="text-[var(--dashboard-accent)]" /><Skeleton className="h-3 w-24" /></div>
              <Skeleton className="h-8 w-32 rounded-lg" />
            </div>
            <div className="flex-1 space-y-7 overflow-hidden p-6 sm:p-10">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-12 w-4/5 max-w-2xl" />
              <Skeleton className="h-4 w-3/5 max-w-xl" />
              <div className="grid grid-cols-2 gap-4 pt-5 sm:grid-cols-3">
                <Skeleton className="h-28 rounded-2xl" />
                <Skeleton className="h-28 rounded-2xl" />
                <Skeleton className="hidden h-28 rounded-2xl sm:block" />
              </div>
            </div>
          </div>
        </main>

        <aside className="hidden min-h-0 border-l border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] min-[1180px]:block" aria-hidden="true">
          <div className="flex min-h-[104px] items-start gap-3 border-b border-[var(--dashboard-border)] p-[18px]">
            <span className="grid size-[34px] shrink-0 place-items-center rounded-[11px] bg-[var(--dashboard-accent-soft)] text-[var(--dashboard-accent)]"><PanelRight size={16} /></span>
            <div className="space-y-2 pt-1"><Skeleton className="h-2.5 w-16" /><Skeleton className="h-4 w-28" /><Skeleton className="h-2.5 w-40" /></div>
          </div>
          <div className="space-y-3 p-4">
            <InspectorField width="w-16" />
            <InspectorField width="w-20" />
            <InspectorField width="w-24" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        </aside>
      </div>
    </div>
  );
}
