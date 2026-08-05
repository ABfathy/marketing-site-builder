"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Layers3, X } from "lucide-react";
import type { DashboardRole } from "@/lib/dashboard/types";
import { getSchemaFieldOptions } from "@/lib/dashboard/editor/options";

const PAGE_TYPE_OPTIONS = getSchemaFieldOptions("api::page.page", "pageType");

export function NewPageButton({ organizationSlug, siteSlug, role }: { organizationSlug: string; siteSlug: string; role: DashboardRole }) {
  const router = useRouter();
  const canCreate = role !== "viewer";
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("Untitled page");
  const [path, setPath] = useState("/new-page");
  const [pageType, setPageType] = useState("landing");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (!canCreate) return null;

  async function createPage(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: { title, path, pageType, sections: [] } }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error?.message || payload?.error || "Unable to create page.");
      const pageDocumentId = payload?.data?.documentId;
      if (!pageDocumentId) throw new Error("The new page did not return an identifier.");
      router.push(`/organizations/${organizationSlug}/sites/${siteSlug}/pages/${pageDocumentId}/edit`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to create page.");
    } finally {
      setPending(false);
    }
  }

  return <Collapsible open={open} onOpenChange={setOpen} className="relative shrink-0">
    <CollapsibleTrigger asChild><Button type="button"><Layers3 size={16} aria-hidden="true" />New page</Button></CollapsibleTrigger>
    <CollapsibleContent className="absolute right-0 top-12 z-20 w-[min(92vw,32rem)]">
      <Card className="mt-2 p-6 shadow-2xl sm:p-8">
        <div className="flex items-start justify-between gap-4"><div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--dashboard-accent)]">New draft</p><h2 id="new-page-title" className="mt-2 text-xl font-bold tracking-[-0.04em]">Start a page</h2></div><Button type="button" variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Close"><X size={17} aria-hidden="true" /></Button></div>
        <form onSubmit={createPage} className="mt-6 space-y-5"><div className="space-y-2"><Label htmlFor="new-page-title-input">Title</Label><Input id="new-page-title-input" name="title" autoComplete="off" value={title} onChange={(event) => setTitle(event.target.value)} required /></div><div className="space-y-2"><Label htmlFor="new-page-path-input">Path</Label><Input id="new-page-path-input" name="path" autoComplete="off" value={path} onChange={(event) => setPath(event.target.value)} required className="font-[var(--font-dm-mono)]" /></div><div className="space-y-2"><Label htmlFor="new-page-type">Page type</Label><Select value={pageType} onValueChange={setPageType}><SelectTrigger id="new-page-type" className="w-full" aria-label="Page type"><SelectValue /></SelectTrigger><SelectContent>{PAGE_TYPE_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent></Select></div>{error ? <p role="alert" aria-live="polite" className="text-sm text-[var(--dashboard-danger)]">{error}</p> : null}<div className="flex justify-end gap-2 pt-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={pending}>{pending ? "Creating…" : "Create draft"}</Button></div></form>
      </Card>
    </CollapsibleContent>
  </Collapsible>;
}
