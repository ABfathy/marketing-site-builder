"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, KeyRound, PencilLine, ShieldCheck, Trash2, UserPlus, X } from "lucide-react";
import { DashboardAvatar } from "@/components/dashboard/shell/dashboard-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { DashboardMember, DashboardRole } from "@/lib/dashboard/types";

const ROLE_DETAILS = {
  owner: {
    label: "Owner",
    summary: "Full control, including access and publishing.",
    icon: KeyRound,
  },
  admin: {
    label: "Admin",
    summary: "Manages people, sites, drafts, and publishing.",
    icon: ShieldCheck,
  },
  editor: {
    label: "Editor",
    summary: "Creates and publishes content without managing access.",
    icon: PencilLine,
  },
  viewer: {
    label: "Viewer",
    summary: "Reviews published content with read-only access.",
    icon: Eye,
  },
} satisfies Record<DashboardRole, { label: string; summary: string; icon: typeof Eye }>;

type PendingAction = `invite` | `role:${string}` | `revoke:${string}` | null;

export function MembersPanel({ organizationSlug, members, role }: { organizationSlug: string; members: DashboardMember[]; role: DashboardRole }) {
  const router = useRouter();
  const canManage = role === "owner" || role === "admin";
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Exclude<DashboardRole, "owner">>("editor");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [confirmingRevoke, setConfirmingRevoke] = useState<string | null>(null);

  function clearFeedback() {
    setMessage(null);
    setError(null);
  }

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPendingAction("invite");
    clearFeedback();
    try {
      const response = await fetch(`/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: { email, role: inviteRole } }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message || payload?.error || "Unable to invite this person. Check the email and try again.");
      setEmail("");
      setMessage(payload?.meta?.previewUrl ? `Invitation created. Local link: ${payload.meta.previewUrl}` : `Invitation sent to ${email}.`);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to invite this person. Try again.");
    } finally {
      setPendingAction(null);
    }
  }

  async function updateMember(member: DashboardMember, nextRole: DashboardRole) {
    const action = `role:${member.documentId}` as const;
    setPendingAction(action);
    clearFeedback();
    try {
      const response = await fetch(`/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/members/${encodeURIComponent(member.documentId)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message || payload?.error || "Unable to update this role. Try again.");
      setMessage(`${member.username || member.email} is now ${ROLE_DETAILS[nextRole].label}.`);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update this role. Try again.");
    } finally {
      setPendingAction(null);
    }
  }

  async function revoke(member: DashboardMember) {
    const action = `revoke:${member.documentId}` as const;
    setPendingAction(action);
    clearFeedback();
    try {
      const response = await fetch(`/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/members/${encodeURIComponent(member.documentId)}/revoke`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message || payload?.error || "Unable to revoke access. Try again.");
      setConfirmingRevoke(null);
      setMessage(`Access revoked for ${member.username || member.email}.`);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to revoke access. Try again.");
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[30px] bg-[var(--dashboard-surface)]">
      <header className="flex flex-col gap-5 border-b border-[var(--dashboard-border)] py-6 pl-5 pr-16 sm:flex-row sm:items-end sm:justify-between sm:py-7 sm:pl-7 sm:pr-20">
        <div className="max-w-xl">
          <div className="flex items-center gap-2 text-[var(--dashboard-accent)]">
            <ShieldCheck size={16} aria-hidden="true" />
            <p className="text-[10px] font-bold uppercase tracking-[0.18em]">Access &amp; permissions</p>
          </div>
          <h2 className="mt-3 text-balance text-2xl font-bold tracking-[-0.045em] text-[var(--dashboard-fg)]">Your team, with clear boundaries.</h2>
          <p className="mt-2 max-w-lg text-pretty text-sm leading-6 text-[var(--dashboard-muted-strong)]">Assign the smallest role each person needs. Owners remain protected from accidental role changes or removal.</p>
        </div>
        <div className="flex shrink-0 items-baseline gap-2 rounded-2xl bg-[var(--dashboard-surface-soft)] px-4 py-3 shadow-[inset_0_0_0_1px_var(--dashboard-border)]">
          <span className="font-[var(--font-dm-mono)] text-2xl font-medium tabular-nums text-[var(--dashboard-fg)]">{members.length}</span>
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--dashboard-muted)]">active</span>
        </div>
      </header>

      <div className="grid min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain lg:grid-cols-[minmax(0,1.45fr)_minmax(19rem,.75fr)]">
        <div className="min-w-0 p-4 sm:p-6 lg:border-r lg:border-[var(--dashboard-border)]">
          <div className="space-y-2">
            {members.length ? members.map((member) => {
              const details = ROLE_DETAILS[member.role];
              const RoleIcon = details.icon;
              const rolePending = pendingAction === `role:${member.documentId}`;
              const revokePending = pendingAction === `revoke:${member.documentId}`;
              const isConfirming = confirmingRevoke === member.documentId;

              return (
                <article key={member.documentId} className="group rounded-[20px] bg-[var(--dashboard-surface-soft)] p-4 shadow-[inset_0_0_0_1px_var(--dashboard-border)] transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-[inset_0_0_0_1px_var(--dashboard-border-strong),var(--dashboard-shadow)]">
                  <div className="flex min-w-0 flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                    <div className="flex min-w-0 items-center gap-3.5">
                      <DashboardAvatar identity={member.email} size={44} className="rounded-[14px]" />
                      <div className="min-w-0">
                        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                          <h3 className="max-w-full truncate text-sm font-bold text-[var(--dashboard-fg)]">{member.username || member.email}</h3>
                          {member.role === "owner" ? <span className="inline-flex min-h-5 items-center gap-1 rounded-full bg-[var(--dashboard-accent-soft)] px-2 text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--dashboard-accent)]"><KeyRound size={10} aria-hidden="true" />Protected</span> : null}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[var(--dashboard-muted)]">{member.email}</p>
                      </div>
                    </div>

                    <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center xl:justify-end">
                      {canManage && member.role !== "owner" ? (
                        <Select value={member.role} disabled={Boolean(pendingAction)} onValueChange={(value) => void updateMember(member, value as DashboardRole)}>
                          <SelectTrigger className="h-10 w-full min-w-[9rem] bg-[var(--dashboard-surface)] text-xs font-semibold sm:w-auto" aria-label={`Role for ${member.email}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="admin">Admin</SelectItem>
                            <SelectItem value="editor">Editor</SelectItem>
                            <SelectItem value="viewer">Viewer</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--dashboard-surface)] px-3 text-xs font-semibold text-[var(--dashboard-muted-strong)] shadow-[inset_0_0_0_1px_var(--dashboard-border)]"><RoleIcon size={14} aria-hidden="true" />{details.label}</span>
                      )}

                      {canManage && member.role !== "owner" ? (
                        isConfirming ? (
                          <div className="flex items-center gap-1.5" role="group" aria-label={`Confirm revoke access for ${member.email}`}>
                            <Button type="button" variant="ghost" size="sm" disabled={revokePending} onClick={() => setConfirmingRevoke(null)} className="min-h-10 text-xs"><X size={14} aria-hidden="true" />Cancel</Button>
                            <Button type="button" variant="ghost" size="sm" disabled={revokePending} onClick={() => void revoke(member)} className="min-h-10 bg-[var(--dashboard-danger-soft)] text-xs text-[var(--dashboard-danger)] hover:bg-[var(--dashboard-danger-soft)] hover:text-[var(--dashboard-danger)]"><Trash2 size={14} aria-hidden="true" />{revokePending ? "Revoking…" : "Confirm Revoke"}</Button>
                          </div>
                        ) : (
                          <Button type="button" variant="ghost" size="icon-lg" disabled={Boolean(pendingAction)} onClick={() => setConfirmingRevoke(member.documentId)} aria-label={`Revoke access for ${member.email}`} className="size-10 text-[var(--dashboard-muted)] hover:bg-[var(--dashboard-danger-soft)] hover:text-[var(--dashboard-danger)]"><Trash2 size={15} aria-hidden="true" /></Button>
                        )
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-3 flex items-start gap-2 border-t border-[var(--dashboard-border)] pt-3 text-xs leading-5 text-[var(--dashboard-muted)]">
                    <RoleIcon size={14} className="mt-0.5 shrink-0 text-[var(--dashboard-accent)]" aria-hidden="true" />
                    <span>{rolePending ? "Updating role…" : details.summary}</span>
                  </div>
                </article>
              );
            }) : (
              <div className="rounded-[20px] border border-dashed border-[var(--dashboard-border-strong)] p-8 text-center">
                <p className="text-sm font-semibold text-[var(--dashboard-fg)]">No active members yet.</p>
                <p className="mt-2 text-sm text-[var(--dashboard-muted)]">Invite someone to start collaborating.</p>
              </div>
            )}
          </div>
        </div>

        <aside className="min-w-0 border-t border-[var(--dashboard-border)] bg-[color-mix(in_srgb,var(--dashboard-surface-soft)_62%,transparent)] p-5 sm:p-6 lg:border-t-0">
          <div className="lg:sticky lg:top-7">
            <span className="grid size-11 place-items-center rounded-[14px] bg-[var(--dashboard-accent-soft)] text-[var(--dashboard-accent)]"><UserPlus size={18} aria-hidden="true" /></span>
            <h3 className="mt-5 text-balance text-lg font-bold tracking-[-0.035em] text-[var(--dashboard-fg)]">Invite a collaborator</h3>
            <p className="mt-2 text-pretty text-xs leading-5 text-[var(--dashboard-muted)]">They’ll receive access at the selected level. You can change or revoke it later.</p>

            {canManage ? (
              <form onSubmit={invite} className="mt-6 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="member-invite-email" className="text-xs font-semibold">Email address</Label>
                  <Input id="member-invite-email" name="email" autoComplete="email" spellCheck={false} value={email} onChange={(event) => setEmail(event.target.value)} type="email" placeholder="name@company.com…" required className="h-11 bg-[var(--dashboard-surface)]" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="member-invite-role" className="text-xs font-semibold">Starting role</Label>
                  <Select value={inviteRole} disabled={pendingAction === "invite"} onValueChange={(value) => setInviteRole(value as typeof inviteRole)}>
                    <SelectTrigger id="member-invite-role" className="h-11 w-full bg-[var(--dashboard-surface)]" aria-label="Starting role"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="editor">Editor</SelectItem>
                      <SelectItem value="viewer">Viewer</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs leading-5 text-[var(--dashboard-muted)]">{ROLE_DETAILS[inviteRole].summary}</p>
                </div>
                <Button type="submit" disabled={pendingAction === "invite"} className="min-h-11 w-full active:scale-[0.96]"><UserPlus size={15} aria-hidden="true" />{pendingAction === "invite" ? "Sending Invitation…" : "Send Invitation"}</Button>
              </form>
            ) : (
              <p className="mt-6 rounded-xl bg-[var(--dashboard-surface)] p-4 text-xs leading-5 text-[var(--dashboard-muted-strong)] shadow-[inset_0_0_0_1px_var(--dashboard-border)]">Only owners and admins can invite or manage members.</p>
            )}

            <div className="mt-6 space-y-2 border-t border-[var(--dashboard-border)] pt-5">
              {(["admin", "editor", "viewer"] as const).map((roleName) => {
                const details = ROLE_DETAILS[roleName];
                const Icon = details.icon;
                return <div key={roleName} className="flex items-start gap-2.5"><Icon size={14} className="mt-0.5 shrink-0 text-[var(--dashboard-accent)]" aria-hidden="true" /><p className="text-xs leading-5 text-[var(--dashboard-muted)]"><strong className="font-semibold text-[var(--dashboard-muted-strong)]">{details.label}:</strong> {details.summary}</p></div>;
              })}
            </div>
          </div>
        </aside>
      </div>

      <div aria-live="polite" aria-atomic="true">
        {message ? <p className="border-t border-[var(--dashboard-border)] bg-[color-mix(in_srgb,var(--dashboard-success)_8%,transparent)] px-5 py-3 text-sm text-[var(--dashboard-success)] sm:px-7" role="status">{message}</p> : null}
        {error ? <p role="alert" className="border-t border-[var(--dashboard-border)] bg-[var(--dashboard-danger-soft)] px-5 py-3 text-sm text-[var(--dashboard-danger)] sm:px-7">{error}</p> : null}
      </div>
    </section>
  );
}
