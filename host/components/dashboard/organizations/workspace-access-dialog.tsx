"use client";

import { Dialog } from "radix-ui";
import { ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MembersPanel } from "@/components/dashboard/organizations/members-panel";
import { useDashboardPortalContainer } from "@/components/dashboard/shell/dashboard-portal";
import type { DashboardMember, DashboardRole } from "@/lib/dashboard/types";

export function WorkspaceAccessDialog({ organizationSlug, members, role }: { organizationSlug: string; members: DashboardMember[]; role: DashboardRole }) {
  const portalContainer = useDashboardPortalContainer();

  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <Button type="button" variant="outline" className="min-h-11 gap-2 rounded-xl bg-[var(--dashboard-surface)] px-4 shadow-[var(--dashboard-shadow)] transition-[background-color,border-color,color,transform] duration-200 hover:border-[var(--dashboard-accent)] hover:bg-[var(--dashboard-surface-hover)] active:scale-[0.96]">
          <ShieldCheck size={16} aria-hidden="true" />
          Manage Access
          <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-[var(--dashboard-accent-soft)] px-1.5 font-[var(--font-dm-mono)] text-[10px] tabular-nums text-[var(--dashboard-accent)]">{members.length}</span>
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal container={portalContainer ?? undefined}>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-black/55 backdrop-blur-md transition-[opacity,backdrop-filter] duration-200 data-[state=closed]:opacity-0 data-[state=open]:opacity-100 motion-reduce:backdrop-blur-none" />
        <Dialog.Content
          data-workspace-access-dialog
          className="fixed left-1/2 top-1/2 z-[90] flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[1180px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[30px] bg-[var(--dashboard-surface)] font-[var(--font-manrope)] text-[var(--dashboard-fg)] shadow-[0_40px_120px_rgba(0,0,0,.48),0_0_0_1px_var(--dashboard-border-strong)] outline-none transition-[opacity,transform,filter] duration-200 data-[state=closed]:scale-[0.98] data-[state=closed]:opacity-0 data-[state=closed]:blur-[4px] data-[state=open]:scale-100 data-[state=open]:opacity-100 data-[state=open]:blur-0 motion-reduce:transition-none"
        >
          <Dialog.Title className="sr-only">Manage Workspace Access</Dialog.Title>
          <Dialog.Description className="sr-only">Invite collaborators, change roles, or revoke access for this workspace.</Dialog.Description>
          <Dialog.Close asChild>
            <Button type="button" variant="outline" size="icon-lg" aria-label="Close access manager" className="absolute right-4 top-4 z-20 size-10 rounded-xl bg-[var(--dashboard-surface)] shadow-[var(--dashboard-shadow)] active:scale-[0.96]">
              <X size={16} aria-hidden="true" />
            </Button>
          </Dialog.Close>
          <MembersPanel organizationSlug={organizationSlug} members={members} role={role} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
