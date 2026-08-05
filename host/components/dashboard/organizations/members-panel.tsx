"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CircleUserRound } from "lucide-react";
import type { DashboardMember, DashboardRole } from "@/lib/dashboard/client";

export function MembersPanel({ organizationSlug, members, role }: { organizationSlug: string; members: DashboardMember[]; role: DashboardRole }) {
  const router = useRouter();
  const canManage = role === "owner" || role === "admin";
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Exclude<DashboardRole, "owner">>("editor");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function clearFeedback() {
    setMessage(null);
    setError(null);
  }

  async function invite() {
    setPending(true);
    clearFeedback();
    try {
      const response = await fetch(`/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: { email, role: inviteRole } }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message || payload?.error || "Unable to invite member.");
      setEmail("");
      setMessage(payload?.meta?.previewUrl ? `Invitation created. Local link: ${payload.meta.previewUrl}` : "Invitation sent.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to invite member.");
    } finally {
      setPending(false);
    }
  }

  async function updateMember(member: DashboardMember, nextRole: DashboardRole) {
    setPending(true);
    clearFeedback();
    try {
      const response = await fetch(`/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/members/${encodeURIComponent(member.documentId)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message || payload?.error || "Unable to update member.");
      setMessage(`${member.email} is now ${nextRole}.`);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update member.");
    } finally {
      setPending(false);
    }
  }

  async function revoke(member: DashboardMember) {
    if (!window.confirm(`Revoke workspace access for ${member.email}?`)) return;
    setPending(true);
    clearFeedback();
    try {
      const response = await fetch(`/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/members/${encodeURIComponent(member.documentId)}/revoke`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message || payload?.error || "Unable to revoke member.");
      setMessage(`Access revoked for ${member.email}.`);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to revoke member.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="mt-8 p-6 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--dashboard-muted)]">People</p>
          <h2 className="mt-2 text-xl font-bold tracking-[-0.04em]">Workspace access</h2>
        </div>
        <span className="inline-flex min-h-6 items-center rounded-full border border-border bg-muted px-2.5 text-xs font-medium text-muted-foreground">
          {members.length} active
        </span>
      </div>

      <div className="mt-6 space-y-3">
        {members.length ? members.map((member) => (
          <div key={member.documentId} className="flex flex-col gap-3 rounded-2xl border border-[var(--dashboard-border)] bg-[var(--dashboard-surface-soft)] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--dashboard-accent-soft)] text-[var(--dashboard-accent)]">
                <CircleUserRound size={17} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{member.username || member.email}</p>
                <p className="truncate text-xs text-[var(--dashboard-muted)]">{member.email}</p>
              </div>
            </div>
            {canManage && member.role !== "owner" ? (
              <div className="flex items-center gap-2">
                <Select value={member.role} disabled={pending} onValueChange={(value) => void updateMember(member, value as DashboardRole)}>
                  <SelectTrigger className="h-9 min-w-[7.5rem] text-xs font-semibold" aria-label={`Role for ${member.email}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="editor">Editor</SelectItem>
                    <SelectItem value="viewer">Viewer</SelectItem>
                  </SelectContent>
                </Select>
                <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => void revoke(member)} className="text-[10px] uppercase tracking-[0.12em] text-[var(--dashboard-danger)] hover:bg-[var(--dashboard-danger-soft)] hover:text-[var(--dashboard-danger)]">
                  Revoke
                </Button>
              </div>
            ) : (
              <span className="inline-flex min-h-6 items-center rounded-full border border-border bg-muted px-2.5 text-xs font-medium capitalize text-muted-foreground">{member.role}</span>
            )}
          </div>
        )) : (
          <p className="rounded-2xl border border-dashed border-[var(--dashboard-border-strong)] p-6 text-sm text-[var(--dashboard-muted)]">No active members yet.</p>
        )}
      </div>

      {canManage ? (
        <div className="mt-6 border-t border-[var(--dashboard-border)] pt-6">
          <Label htmlFor="member-invite-email" className="text-sm font-semibold">Invite someone</Label>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Input id="member-invite-email" name="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} type="email" placeholder="name@company.com" className="min-w-0 flex-1" />
            <Select value={inviteRole} onValueChange={(value) => setInviteRole(value as typeof inviteRole)}>
              <SelectTrigger className="sm:w-36" aria-label="Invite role"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="editor">Editor</SelectItem>
                <SelectItem value="viewer">Viewer</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
              </SelectContent>
            </Select>
            <Button type="button" disabled={pending || !email} onClick={() => void invite}>{pending ? "Working…" : "Invite"}</Button>
          </div>
        </div>
      ) : null}

      {message ? <p className="mt-4 text-sm text-emerald-600 dark:text-emerald-300" role="status" aria-live="polite">{message}</p> : null}
      {error ? <p role="alert" aria-live="polite" className="mt-4 text-sm text-[var(--dashboard-danger)]">{error}</p> : null}
    </Card>
  );
}
