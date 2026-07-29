"use client";

import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Check,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Layers3,
  PanelLeft,
  PanelRight,
  Plus,
  Save,
  Settings2,
  X,
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { EditorSitePreview } from "@/components/dashboard/editor/editor-site-preview";
import type { DashboardPageEditor, DashboardPageRender } from "@/lib/dashboard/client";
import { pathnameWithLocale, type SiteLocale } from "@/lib/site/locale";
import type { EditorRegionId } from "@/lib/site/editor-region";
import { DesktopPreviewCanvas, type PreviewViewport } from "@/components/dashboard/editor/desktop-preview-canvas";
import styles from "@/components/dashboard/editor/page-editor.module.css";

type EditableSection = Record<string, unknown> & { __component: string };

const SECTION_TYPES = [
  { value: "blocks.hero", label: "Hero" },
  { value: "blocks.article-feed", label: "Article feed" },
  { value: "blocks.event-feed", label: "Event feed" },
  { value: "blocks.people-feed", label: "People feed" },
  { value: "blocks.image-banner", label: "Image banner" },
  { value: "blocks.faq-section", label: "FAQ section" },
  { value: "blocks.newsletter-cta", label: "Newsletter CTA" },
] as const;

const PRESENTATION_OPTIONS = [
  { value: "standard", label: "Standard" },
  { value: "technical", label: "Technical" },
  { value: "accented", label: "Accented" },
];

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function asSections(values: unknown[]): EditableSection[] {
  return values.map((value) => {
    const record = asRecord(value);
    return {
      ...record,
      __component: typeof record.__component === "string" ? record.__component : "blocks.hero",
    };
  });
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function numberValue(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function booleanValue(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function recordArray(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value) ? value.map(asRecord) : [];
}

function sectionLabel(component: string): string {
  return SECTION_TYPES.find((option) => option.value === component)?.label ?? "Section";
}

function createSection(component: string): EditableSection {
  const base: EditableSection = { __component: component, anchorId: "", presentation: "standard" };
  if (component === "blocks.hero") return { ...base, headingTreatment: "standard", imageTreatment: "standard", controlsTreatment: "standard", variant: "split", eyebrow: "", heading: "", description: "", slides: [{ tag: "", title: "", description: "" }], primaryCta: null, secondaryCta: null };
  if (component === "blocks.article-feed") return { ...base, cardTreatment: "standard", metadataTreatment: "standard", featuredTreatment: "standard", eyebrow: "", heading: "Articles", description: "", source: "manual", layout: "grid", limit: 6, articles: [] };
  if (component === "blocks.event-feed") return { ...base, rowTreatment: "standard", eyebrow: "", heading: "Events", description: "", layout: "tiles", limit: 4, events: [] };
  if (component === "blocks.people-feed") return { ...base, cardTreatment: "standard", metricTreatment: "standard", eyebrow: "", heading: "People", description: "", layout: "cards", limit: 6, people: [] };
  if (component === "blocks.image-banner") return { ...base, patternTreatment: "none", badgeTreatment: "inline", eyebrow: "", heading: "A new perspective", description: "", badgeLabel: "", variant: "editorial", width: "full-width", overlay: "dark", image: null, link: null };
  if (component === "blocks.faq-section") return { ...base, questionTreatment: "standard", indicatorTreatment: "plain", eyebrow: "", heading: "Frequently asked questions", description: "", items: [{ question: "", answer: "" }] };
  return { ...base, layout: "full-width", formTreatment: "standard", quoteTreatment: "standard", eyebrow: "", heading: "Stay in the loop", description: "", emailPlaceholder: "your@email.com", buttonLabel: "Subscribe", privacyText: "", successMessage: "Thanks for subscribing.", quote: null };
}

function fieldId(label: string) {
  return `editor-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

function TextField({ label, value, onChange, placeholder, hint }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; hint?: string }) {
  const id = fieldId(label);
  return <div className="space-y-2"><Label htmlFor={id}>{label}</Label>{hint ? <p id={`${id}-hint`} className="text-xs leading-5 text-muted-foreground">{hint}</p> : null}<Input id={id} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-describedby={hint ? `${id}-hint` : undefined} /></div>;
}

function TextAreaField({ label, value, onChange, placeholder, hint }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; hint?: string }) {
  const id = fieldId(label);
  return <div className="space-y-2"><Label htmlFor={id}>{label}</Label>{hint ? <p id={`${id}-hint`} className="text-xs leading-5 text-muted-foreground">{hint}</p> : null}<Textarea id={id} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} rows={3} aria-describedby={hint ? `${id}-hint` : undefined} /></div>;
}

function SelectField({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: Array<{ value: string; label: string }> }) {
  const id = fieldId(label);
  return <div className="space-y-2"><Label htmlFor={id}>{label}</Label><Select value={value} onValueChange={onChange}><SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger><SelectContent>{options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent></Select></div>;
}

function NumberField({ label, value, onChange, min = 1, max = 24 }: { label: string; value: number; onChange: (value: number) => void; min?: number; max?: number }) {
  const id = fieldId(label);
  return <div className="space-y-2"><Label htmlFor={id}>{label}</Label><Input id={id} type="number" min={min} max={max} value={value} onChange={(event) => onChange(Math.min(max, Math.max(min, Number(event.target.value) || min)))} className="font-[var(--font-dm-mono)] tabular-nums" /></div>;
}

function ToggleField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <div className="flex min-h-11 items-center justify-between gap-4 rounded-xl border border-border bg-muted/30 px-3.5 text-sm font-semibold"><Label>{label}</Label><Switch checked={checked} onCheckedChange={onChange} aria-label={label} /></div>;
}

function isSelectedItem(region: EditorRegionId | null, collection: "slides" | "faq-items", itemIndex: number) {
  return region?.kind === "content-item" && region.collection === collection && region.itemIndex === itemIndex;
}

function EditorItem({ label, selected, children }: { label: string; selected: boolean; children: ReactNode }) {
  const [manuallyOpen, setManuallyOpen] = useState(true);
  const open = selected || manuallyOpen;

  return <Collapsible open={open} onOpenChange={setManuallyOpen} className={`rounded-xl border bg-[var(--dashboard-surface-soft)] ${selected ? "border-[var(--dashboard-accent)] shadow-[0_0_0_3px_var(--dashboard-accent-soft)]" : "border-[var(--dashboard-border)]"}`}>
    <CollapsibleTrigger className="flex min-h-11 w-full items-center justify-between gap-3 px-4 text-left text-xs font-bold text-[var(--dashboard-muted-strong)] hover:bg-muted/40">
      <span>{label}</span>
      <span className="flex items-center gap-2"><span className={`text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--dashboard-accent)] ${selected ? "" : "sr-only"}`}>Selected</span><ChevronDown size={15} className={`text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} /></span>
    </CollapsibleTrigger>
    <CollapsibleContent className="space-y-4 border-t border-[var(--dashboard-border)] p-4">{children}</CollapsibleContent>
  </Collapsible>;
}

function LinkFields({ label, value, onChange }: { label: string; value: unknown; onChange: (value: Record<string, unknown>) => void }) {
  const link = asRecord(value);
  return <fieldset className="rounded-2xl border border-[var(--dashboard-border)] bg-[var(--dashboard-surface-soft)] p-4"><legend className="px-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--dashboard-muted-strong)]">{label}</legend><div className="mt-2 grid gap-4 sm:grid-cols-2"><TextField label="Label" value={stringValue(link.label)} onChange={(next) => onChange({ ...link, label: next })} /><TextField label="URL" value={stringValue(link.href)} onChange={(next) => onChange({ ...link, href: next })} placeholder="/about" /><SelectField label="Style" value={stringValue(link.variant) || "default"} onChange={(next) => onChange({ ...link, variant: next })} options={[{ value: "default", label: "Default" }, { value: "primary", label: "Primary" }, { value: "secondary", label: "Secondary" }]} /><ToggleField label="Open in new tab" checked={booleanValue(link.openInNewTab)} onChange={(next) => onChange({ ...link, openInNewTab: next })} /></div></fieldset>;
}

function HeroFields({ section, selectedRegion, onChange, onItemChange, onItemAdd, onItemRemove }: SectionFieldsProps) {
  const slides = recordArray(section.slides);
  return <>
    <div className="grid gap-4 sm:grid-cols-2"><TextField label="Eyebrow" value={stringValue(section.eyebrow)} onChange={(value) => onChange("eyebrow", value)} /><TextField label="Heading accent" value={stringValue(section.headingAccentWord)} onChange={(value) => onChange("headingAccentWord", value)} /><TextField label="Heading" value={stringValue(section.heading)} onChange={(value) => onChange("heading", value)} /><SelectField label="Layout" value={stringValue(section.variant) || "split"} onChange={(value) => onChange("variant", value)} options={[{ value: "full-bleed", label: "Full bleed" }, { value: "split", label: "Split" }, { value: "orbit", label: "Orbit" }]} /></div>
    <TextAreaField label="Description" value={stringValue(section.description)} onChange={(value) => onChange("description", value)} />
    <div className="grid gap-4 sm:grid-cols-3"><SelectField label="Heading treatment" value={stringValue(section.headingTreatment) || "standard"} onChange={(value) => onChange("headingTreatment", value)} options={[{ value: "standard", label: "Standard" }, { value: "accented", label: "Accented" }]} /><SelectField label="Image treatment" value={stringValue(section.imageTreatment) || "standard"} onChange={(value) => onChange("imageTreatment", value)} options={[{ value: "standard", label: "Standard" }, { value: "outlined", label: "Outlined" }]} /><SelectField label="Controls" value={stringValue(section.controlsTreatment) || "standard"} onChange={(value) => onChange("controlsTreatment", value)} options={[{ value: "standard", label: "Standard" }, { value: "framed", label: "Framed" }]} /></div>
    <div className="rounded-2xl border border-[var(--dashboard-border)] p-4"><div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--dashboard-muted-strong)]">Hero slides</p><p className="mt-1 text-xs text-[var(--dashboard-muted)]">Edit the copy while keeping connected images and articles intact.</p></div><Button type="button" variant="outline" onClick={() => onItemAdd("slides", { tag: "", title: "", description: "" })}>+ Add slide</Button></div><div className="mt-4 space-y-4">{slides.map((slide, index) => <EditorItem key={`slide-${index}`} label={`Slide ${index + 1}`} selected={isSelectedItem(selectedRegion, "slides", index)}><div className="flex justify-end">{slides.length > 1 ? <Button type="button" variant="ghost" size="sm" onClick={() => onItemRemove("slides", index)} className="text-[10px] uppercase tracking-[0.12em] text-[var(--dashboard-danger)] hover:bg-[var(--dashboard-danger-soft)] hover:text-[var(--dashboard-danger)]">Remove</Button> : null}</div><div className="grid gap-4 sm:grid-cols-2"><TextField label="Tag" value={stringValue(slide.tag)} onChange={(value) => onItemChange("slides", index, "tag", value)} /><TextField label="Title" value={stringValue(slide.title)} onChange={(value) => onItemChange("slides", index, "title", value)} /></div><TextAreaField label="Description" value={stringValue(slide.description)} onChange={(value) => onItemChange("slides", index, "description", value)} /><div className="grid gap-4 sm:grid-cols-2"><TextField label="Metric" value={stringValue(slide.metric)} onChange={(value) => onItemChange("slides", index, "metric", value)} /><TextField label="Metric label" value={stringValue(slide.metricLabel)} onChange={(value) => onItemChange("slides", index, "metricLabel", value)} /></div></EditorItem>)}</div></div>
    <div className="grid gap-4 sm:grid-cols-2"><LinkFields label="Primary action" value={section.primaryCta} onChange={(value) => onChange("primaryCta", value)} /><LinkFields label="Secondary action" value={section.secondaryCta} onChange={(value) => onChange("secondaryCta", value)} /></div>
  </>;
}

type SectionFieldsProps = {
  section: EditableSection;
  selectedRegion: EditorRegionId | null;
  onChange: (field: string, value: unknown) => void;
  onItemChange: (field: string, index: number, itemField: string, value: unknown) => void;
  onItemAdd: (field: string, value: Record<string, unknown>) => void;
  onItemRemove: (field: string, index: number) => void;
};

function SectionFields({ section, selectedRegion, onChange, onItemChange, onItemAdd, onItemRemove }: SectionFieldsProps) {
  const component = section.__component;
  if (component === "blocks.hero") return <HeroFields section={section} selectedRegion={selectedRegion} onChange={onChange} onItemChange={onItemChange} onItemAdd={onItemAdd} onItemRemove={onItemRemove} />;

  if (component === "blocks.article-feed" || component === "blocks.event-feed" || component === "blocks.people-feed") {
    const isArticle = component === "blocks.article-feed";
    const isPeople = component === "blocks.people-feed";
    return <>
      <div className="grid gap-4 sm:grid-cols-2"><TextField label="Eyebrow" value={stringValue(section.eyebrow)} onChange={(value) => onChange("eyebrow", value)} /><TextField label="Heading" value={stringValue(section.heading)} onChange={(value) => onChange("heading", value)} /></div>
      <TextAreaField label="Description" value={stringValue(section.description)} onChange={(value) => onChange("description", value)} />
      <div className="grid gap-4 sm:grid-cols-3"><SelectField label="Layout" value={stringValue(section.layout) || (isArticle ? "grid" : isPeople ? "cards" : "tiles")} onChange={(value) => onChange("layout", value)} options={isArticle ? [{ value: "grid", label: "Grid" }, { value: "list", label: "List" }, { value: "carousel", label: "Carousel" }, { value: "featured-stack", label: "Featured stack" }] : isPeople ? [{ value: "circles", label: "Circles" }, { value: "cards", label: "Cards" }, { value: "list", label: "List" }, { value: "meter", label: "Meter" }] : [{ value: "list", label: "List" }, { value: "tiles", label: "Tiles" }]} /><NumberField label="Items to show" value={numberValue(section.limit, isArticle ? 6 : isPeople ? 6 : 4)} onChange={(value) => onChange("limit", value)} />{isArticle ? <SelectField label="Source" value={stringValue(section.source) || "manual"} onChange={(value) => onChange("source", value)} options={[{ value: "manual", label: "Manual" }, { value: "latest", label: "Latest" }, { value: "category", label: "Category" }]} /> : <SelectField label={isPeople ? "Card treatment" : "Row treatment"} value={stringValue(isPeople ? section.cardTreatment : section.rowTreatment) || "standard"} onChange={(value) => onChange(isPeople ? "cardTreatment" : "rowTreatment", value)} options={isPeople ? [{ value: "standard", label: "Standard" }, { value: "technical", label: "Technical" }, { value: "accented", label: "Accented" }] : [{ value: "standard", label: "Standard" }, { value: "accented", label: "Accented" }]} />}</div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{isArticle ? <><ToggleField label="Show author" checked={booleanValue(section.showAuthor, true)} onChange={(value) => onChange("showAuthor", value)} /><ToggleField label="Show category" checked={booleanValue(section.showCategory, true)} onChange={(value) => onChange("showCategory", value)} /><ToggleField label="Show read time" checked={booleanValue(section.showReadTime, true)} onChange={(value) => onChange("showReadTime", value)} /><ToggleField label="Show cover" checked={booleanValue(section.showCover)} onChange={(value) => onChange("showCover", value)} /><ToggleField label="Show description" checked={booleanValue(section.showDescription)} onChange={(value) => onChange("showDescription", value)} /><ToggleField label="Show signal score" checked={booleanValue(section.showSignalScore)} onChange={(value) => onChange("showSignalScore", value)} /></> : isPeople ? <ToggleField label="Show coverage" checked={booleanValue(section.showCoverage)} onChange={(value) => onChange("showCoverage", value)} /> : null}</div>
    </>;
  }

  if (component === "blocks.image-banner") return <><div className="grid gap-4 sm:grid-cols-2"><TextField label="Eyebrow" value={stringValue(section.eyebrow)} onChange={(value) => onChange("eyebrow", value)} /><TextField label="Badge label" value={stringValue(section.badgeLabel)} onChange={(value) => onChange("badgeLabel", value)} /><TextField label="Heading" value={stringValue(section.heading)} onChange={(value) => onChange("heading", value)} /><SelectField label="Variant" value={stringValue(section.variant) || "editorial"} onChange={(value) => onChange("variant", value)} options={[{ value: "editorial", label: "Editorial" }, { value: "report", label: "Report" }, { value: "field-guide", label: "Field guide" }]} /><SelectField label="Width" value={stringValue(section.width) || "full-width"} onChange={(value) => onChange("width", value)} options={[{ value: "full-width", label: "Full width" }, { value: "inset", label: "Inset" }]} /><SelectField label="Overlay" value={stringValue(section.overlay) || "dark"} onChange={(value) => onChange("overlay", value)} options={[{ value: "dark", label: "Dark" }, { value: "light", label: "Light" }]} /><SelectField label="Pattern" value={stringValue(section.patternTreatment) || "none"} onChange={(value) => onChange("patternTreatment", value)} options={[{ value: "none", label: "None" }, { value: "grid", label: "Grid" }, { value: "rings", label: "Rings" }]} /><SelectField label="Badge treatment" value={stringValue(section.badgeTreatment) || "inline"} onChange={(value) => onChange("badgeTreatment", value)} options={[{ value: "inline", label: "Inline" }, { value: "floating", label: "Floating" }, { value: "inline-floating", label: "Inline + floating" }]} /></div><TextAreaField label="Description" value={stringValue(section.description)} onChange={(value) => onChange("description", value)} /><p className="rounded-xl border border-dashed border-[var(--dashboard-border-strong)] px-3.5 py-3 text-xs leading-5 text-[var(--dashboard-muted)]">The existing image stays attached to this section. Replace media from the CMS asset field when you need a different image.</p></>;

  if (component === "blocks.faq-section") {
    const items = recordArray(section.items);
    return <><div className="grid gap-4 sm:grid-cols-2"><TextField label="Eyebrow" value={stringValue(section.eyebrow)} onChange={(value) => onChange("eyebrow", value)} /><TextField label="Heading" value={stringValue(section.heading)} onChange={(value) => onChange("heading", value)} /></div><TextAreaField label="Description" value={stringValue(section.description)} onChange={(value) => onChange("description", value)} /><div className="grid gap-4 sm:grid-cols-2"><SelectField label="Question treatment" value={stringValue(section.questionTreatment) || "standard"} onChange={(value) => onChange("questionTreatment", value)} options={[{ value: "standard", label: "Standard" }, { value: "accented", label: "Accented" }]} /><SelectField label="Indicator" value={stringValue(section.indicatorTreatment) || "plain"} onChange={(value) => onChange("indicatorTreatment", value)} options={[{ value: "plain", label: "Plain" }, { value: "filled", label: "Filled" }]} /></div><div className="rounded-2xl border border-[var(--dashboard-border)] p-4"><div className="flex items-center justify-between gap-3"><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--dashboard-muted-strong)]">Questions</p><Button type="button" variant="outline" onClick={() => onItemAdd("items", { question: "", answer: "" })}>+ Add question</Button></div><div className="mt-4 space-y-4">{items.map((item, index) => <EditorItem key={`faq-${index}`} label={`Question ${index + 1}`} selected={isSelectedItem(selectedRegion, "faq-items", index)}><div className="flex justify-end"><Button type="button" variant="ghost" size="sm" onClick={() => onItemRemove("items", index)} className="text-[10px] uppercase tracking-[0.12em] text-[var(--dashboard-danger)] hover:bg-[var(--dashboard-danger-soft)] hover:text-[var(--dashboard-danger)]">Remove</Button></div><TextField label="Question" value={stringValue(item.question)} onChange={(value) => onItemChange("items", index, "question", value)} /><TextAreaField label="Answer" value={stringValue(item.answer)} onChange={(value) => onItemChange("items", index, "answer", value)} /></EditorItem>)}</div></div></>;
  }

  return <><div className="grid gap-4 sm:grid-cols-2"><TextField label="Eyebrow" value={stringValue(section.eyebrow)} onChange={(value) => onChange("eyebrow", value)} /><TextField label="Heading" value={stringValue(section.heading)} onChange={(value) => onChange("heading", value)} /><SelectField label="Layout" value={stringValue(section.layout) || "full-width"} onChange={(value) => onChange("layout", value)} options={[{ value: "split", label: "Split" }, { value: "centered", label: "Centered" }, { value: "full-width", label: "Full width" }]} /><SelectField label="Form treatment" value={stringValue(section.formTreatment) || "standard"} onChange={(value) => onChange("formTreatment", value)} options={PRESENTATION_OPTIONS} /><SelectField label="Quote treatment" value={stringValue(section.quoteTreatment) || "standard"} onChange={(value) => onChange("quoteTreatment", value)} options={[{ value: "standard", label: "Standard" }, { value: "editorial", label: "Editorial" }]} /><TextField label="Email placeholder" value={stringValue(section.emailPlaceholder)} onChange={(value) => onChange("emailPlaceholder", value)} /></div><TextAreaField label="Description" value={stringValue(section.description)} onChange={(value) => onChange("description", value)} /><div className="grid gap-4 sm:grid-cols-2"><TextField label="Button label" value={stringValue(section.buttonLabel)} onChange={(value) => onChange("buttonLabel", value)} /><TextField label="Success message" value={stringValue(section.successMessage)} onChange={(value) => onChange("successMessage", value)} /><TextField label="Privacy text" value={stringValue(section.privacyText)} onChange={(value) => onChange("privacyText", value)} /></div></>;
}

function SectionEditor({ section, selectedRegion, index, total, onChange, onMove, onRemove, onItemChange, onItemAdd, onItemRemove }: { section: EditableSection; selectedRegion: EditorRegionId | null; index: number; total: number; onChange: (field: string, value: unknown) => void; onMove: (direction: -1 | 1) => void; onRemove: () => void; onItemChange: SectionFieldsProps["onItemChange"]; onItemAdd: SectionFieldsProps["onItemAdd"]; onItemRemove: SectionFieldsProps["onItemRemove"] }) {
  return <Card className="overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--dashboard-border)] px-4 py-4"><div className="flex min-w-0 items-center gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--dashboard-accent-soft)] font-[var(--font-dm-mono)] text-xs text-[var(--dashboard-accent)]">{String(index + 1).padStart(2, "0")}</span><div className="min-w-0"><p className="truncate text-sm font-bold text-[var(--dashboard-fg)]">{sectionLabel(section.__component)}</p><p className="mt-0.5 truncate font-[var(--font-dm-mono)] text-[10px] text-[var(--dashboard-muted)]">{section.__component}</p></div></div><div className="flex items-center gap-1"><Button type="button" variant="ghost" onClick={() => onMove(-1)} disabled={index === 0} aria-label="Move section up" className="size-9 px-0"><ChevronUp size={16} /></Button><Button type="button" variant="ghost" onClick={() => onMove(1)} disabled={index === total - 1} aria-label="Move section down" className="size-9 px-0"><ChevronDown size={16} /></Button><Button type="button" variant="ghost" onClick={onRemove} aria-label={`Remove ${sectionLabel(section.__component)} section`} className="ml-1 min-h-9 px-2 text-[10px] uppercase tracking-[0.12em] text-[var(--dashboard-danger)] hover:bg-[var(--dashboard-danger-soft)] hover:text-[var(--dashboard-danger)]">Remove</Button></div></div>{selectedRegion?.kind === "content-item" && selectedRegion.sectionIndex === index ? <p className="border-b border-[var(--dashboard-border)] bg-[var(--dashboard-accent-soft)] px-4 py-3 text-xs leading-5 text-[var(--dashboard-fg)]">Selected {selectedRegion.collection.replace("-items", "")} item {selectedRegion.itemIndex + 1}. Editable item fields are expanded when this block supports them; connected collection content remains managed by the CMS.</p> : null}<Collapsible defaultOpen><CollapsibleTrigger className="flex min-h-12 w-full items-center justify-between gap-3 border-b border-[var(--dashboard-border)] px-4 text-left text-xs font-bold text-foreground hover:bg-muted/50 sm:px-5"><span>Block content</span><ChevronDown size={16} className="text-muted-foreground" /></CollapsibleTrigger><CollapsibleContent className="space-y-5 p-4 sm:p-5"><div className="grid gap-4 sm:grid-cols-2"><TextField label="Section anchor" value={stringValue(section.anchorId)} onChange={(value) => onChange("anchorId", value)} placeholder="about" hint="Optional. Use a short ID for navigation links." /><SelectField label="Presentation" value={stringValue(section.presentation) || "standard"} onChange={(value) => onChange("presentation", value)} options={PRESENTATION_OPTIONS} /></div><SectionFields section={section} selectedRegion={selectedRegion} onChange={onChange} onItemChange={onItemChange} onItemAdd={onItemAdd} onItemRemove={onItemRemove} /></CollapsibleContent></Collapsible></Card>;
}

function SiteRegionInspector({ kind }: { kind: "site-header" | "site-footer" }) {
  const title = kind === "site-header" ? "Site header" : "Site footer";
  return <Card className="p-5"><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--dashboard-accent)]">Site-wide region</p><h3 className="mt-2 text-lg font-bold tracking-[-0.03em] text-[var(--dashboard-fg)]">{title}</h3><p className="mt-2 text-sm leading-6 text-[var(--dashboard-muted-strong)]">This region is selected in the draft preview. Site-wide navigation and footer content are managed separately from page blocks.</p></Card>;
}

function sectionSummary(section: EditableSection): string {
  const heading = stringValue(section.heading).trim();
  if (heading) return heading;
  const slides = recordArray(section.slides);
  return stringValue(slides[0]?.title).trim() || "Untitled block";
}

type EditorAction = "save" | "publish" | "locale";

export function PageEditor({ organizationSlug, siteSlug, editor, draftRender }: { organizationSlug: string; siteSlug: string; editor: DashboardPageEditor; draftRender: DashboardPageRender | null }) {
  const [title, setTitle] = useState(editor.title);
  const [path, setPath] = useState(editor.path);
  const [pageType, setPageType] = useState(editor.pageType ?? "landing");
  const [sections, setSections] = useState<EditableSection[]>(() => asSections(editor.sections));
  const [newSectionType, setNewSectionType] = useState<string>(SECTION_TYPES[0].value);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [selectedRegion, setSelectedRegion] = useState<EditorRegionId | null>(null);
  const [locale, setLocale] = useState<SiteLocale>(editor.locale ?? "en");
  const [previewData, setPreviewData] = useState<DashboardPageRender | null>(draftRender);
  const [viewport, setViewport] = useState<PreviewViewport>("desktop");
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<EditorAction | null>(null);

  const livePreview = useMemo(() => {
    if (!previewData) return null;
    return {
      ...previewData,
      locale,
      page: {
        ...previewData.page,
        title,
        path,
        pageType,
        sections: sections as unknown as DashboardPageRender["page"]["sections"],
      },
    };
  }, [locale, pageType, path, previewData, sections, title]);

  const selectedSection = selectedIndex == null ? null : sections[selectedIndex] ?? null;
  const publicPath = pathnameWithLocale(`/${siteSlug}${path === "/" ? "" : path}`, siteSlug, locale);

  function selectRegion(region: EditorRegionId) {
    setSelectedRegion(region);
    if (region.kind === "page-section" || region.kind === "content-item") setSelectedIndex(region.sectionIndex);
    else setSelectedIndex(null);
    setRightOpen(true);
  }

  function markDirty() {
    setDirty(true);
    setMessage(null);
  }

  function updateSection(index: number, field: string, value: unknown) {
    markDirty();
    setSections((current) => current.map((section, sectionIndex) => sectionIndex === index ? { ...section, [field]: value } : section));
  }

  function updateSectionItem(index: number, field: string, itemIndex: number, itemField: string, value: unknown) {
    markDirty();
    setSections((current) => current.map((section, sectionIndex) => {
      if (sectionIndex !== index) return section;
      const items = Array.isArray(section[field]) ? section[field] as unknown[] : [];
      return { ...section, [field]: items.map((item, currentItemIndex) => currentItemIndex === itemIndex ? { ...asRecord(item), [itemField]: value } : item) };
    }));
  }

  function addSectionItem(index: number, field: string, value: Record<string, unknown>) {
    markDirty();
    setSections((current) => current.map((section, sectionIndex) => sectionIndex === index ? { ...section, [field]: [...(Array.isArray(section[field]) ? section[field] as unknown[] : []), value] } : section));
  }

  function removeSectionItem(index: number, field: string, itemIndex: number) {
    markDirty();
    setSections((current) => current.map((section, sectionIndex) => sectionIndex === index ? { ...section, [field]: (Array.isArray(section[field]) ? section[field] as unknown[] : []).filter((_, currentItemIndex) => currentItemIndex !== itemIndex) } : section));
  }

  function moveSection(index: number, direction: -1 | 1) {
    markDirty();
    setSections((current) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= current.length) return current;
      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
  }

  function addSection() {
    markDirty();
    const nextIndex = sections.length;
    setSections([...sections, createSection(newSectionType)]);
    setSelectedIndex(nextIndex);
    setSelectedRegion({ kind: "page-section", sectionIndex: nextIndex });
    setRightOpen(true);
  }

  const save = useCallback(async (options?: { silent?: boolean }): Promise<boolean> => {
    setPendingAction("save");
    setError(null);
    if (!options?.silent) setMessage(null);
    try {
      const response = await fetch(`/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(editor.documentId)}/draft`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: { title, path, pageType, sections, locale } }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error?.message || payload?.error || "Unable to save draft.");
      setDirty(false);
      if (!options?.silent) setMessage("Draft saved.");
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save draft.");
      return false;
    } finally {
      setPendingAction(null);
    }
  }, [editor.documentId, locale, pageType, path, sections, siteSlug, title, organizationSlug]);

  async function publishDraft() {
    setPendingAction("publish");
    setError(null);
    setMessage(null);
    try {
      if (dirty && !(await save({ silent: true }))) return;
      const response = await fetch(`/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(editor.documentId)}/publish`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ locale }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error?.message || payload?.error || "Unable to publish page.");
      setMessage("Draft published.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to publish page.");
    } finally {
      setPendingAction(null);
    }
  }

  async function changeLocale(nextLocale: SiteLocale) {
    if (nextLocale === locale || pendingAction) return;
    if (dirty && !(await save({ silent: true }))) return;
    setPendingAction("locale");
    setError(null);
    setMessage(null);
    try {
      const editorUrl = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(editor.documentId)}/editor?locale=${nextLocale}`;
      const renderUrl = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(editor.documentId)}/render?status=draft&locale=${nextLocale}`;
      const [editorResponse, renderResponse] = await Promise.all([fetch(editorUrl), fetch(renderUrl)]);
      const nextEditor = await editorResponse.json();
      const nextRender = await renderResponse.json();
      if (!editorResponse.ok || !renderResponse.ok || !nextEditor?.data || !nextRender?.data) {
        throw new Error(nextEditor?.error?.message || nextRender?.error?.message || "This language does not have a draft yet.");
      }
      setTitle(nextEditor.data.title);
      setPath(nextEditor.data.path);
      setPageType(nextEditor.data.pageType ?? "landing");
      setSections(asSections(nextEditor.data.sections));
      setPreviewData(nextRender.data as DashboardPageRender);
      setLocale(nextLocale);
      setSelectedIndex(null);
      setSelectedRegion(null);
      setDirty(false);
      setMessage(nextLocale === "ar" ? "Arabic draft loaded." : "English draft loaded.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to switch language.");
    } finally {
      setPendingAction(null);
    }
  }

  function removeSelectedSection() {
    if (selectedIndex == null) return;
    markDirty();
    const nextSelectedIndex = sections.length <= 1 ? null : Math.min(selectedIndex, sections.length - 2);
    setSections((current) => current.filter((_, index) => index !== selectedIndex));
    setSelectedIndex(nextSelectedIndex);
    setSelectedRegion(nextSelectedIndex == null ? null : { kind: "page-section", sectionIndex: nextSelectedIndex });
  }

  function moveSelectedSection(direction: -1 | 1) {
    if (selectedIndex == null) return;
    const nextIndex = selectedIndex + direction;
    if (nextIndex < 0 || nextIndex >= sections.length) return;
    moveSection(selectedIndex, direction);
    setSelectedIndex(nextIndex);
    setSelectedRegion({ kind: "page-section", sectionIndex: nextIndex });
  }

  useEffect(() => {
    if (!dirty) return;
    function warnBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    function handleEditorShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (!pendingAction) void save();
      }
      if (event.key === "Escape") {
        setLeftOpen(false);
        setRightOpen(false);
      }
    }
    window.addEventListener("keydown", handleEditorShortcut);
    return () => window.removeEventListener("keydown", handleEditorShortcut);
  }, [pendingAction, save]);


  return (
    <div dir="ltr" className={styles.root} data-editor-workbench>
      <header className={styles.toolbar}>
        <div className={styles.toolbarMain}>
          <Link href={`/organizations/${organizationSlug}/sites/${siteSlug}`} className={styles.backLink} aria-label="Back to site pages">
            <ChevronLeft size={16} aria-hidden="true" />
            <span className="hidden sm:inline">Pages</span>
          </Link>
          <span className={styles.toolbarDivider} aria-hidden="true" />
          <span className={styles.toolbarIcon} aria-hidden="true"><PanelLeft size={17} /></span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className={styles.toolbarTitle}>{title}</h1>
              <span className={dirty ? styles.statusDirty : styles.statusClean}>{dirty ? "Unsaved changes" : "Draft up to date"}</span>
            </div>
            <p className={styles.toolbarMeta}>{path} <span aria-hidden="true">·</span> {locale === "ar" ? "Arabic draft" : "English draft"}</p>
          </div>
        </div>
        <div className={styles.toolbarActions}>
          <Button type="button" variant="ghost" size="icon-lg" className={styles.mobilePanelButton} aria-label="Open layers panel" onClick={() => setLeftOpen(true)}><PanelLeft size={17} /></Button>
          <Select value={locale} onValueChange={(value) => void changeLocale(value as SiteLocale)} disabled={Boolean(pendingAction)}>
            <SelectTrigger aria-label="Editing language" className={styles.localeSelect}><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="en">EN · English</SelectItem><SelectItem value="ar">العربية</SelectItem></SelectContent>
          </Select>
          <Link href={publicPath} target="_blank" rel="noreferrer" className={styles.previewLink}><ExternalLink size={14} aria-hidden="true" />Preview</Link>
          <Button type="button" variant={selectedRegion ? "ghost" : "secondary"} className={styles.pageSettingsButton} onClick={() => { setSelectedRegion(null); setSelectedIndex(null); setRightOpen(true); }}><Settings2 size={15} aria-hidden="true" /><span className="hidden sm:inline">Page</span></Button>
          <Button type="button" variant="outline" disabled={Boolean(pendingAction)} className={styles.saveButton} onClick={() => void save()}><Save size={14} aria-hidden="true" />{pendingAction === "save" ? "Saving…" : "Save"}</Button>
          <Button type="button" disabled={Boolean(pendingAction)} className={styles.publishButton} onClick={() => void publishDraft()}><Check size={14} aria-hidden="true" />{pendingAction === "publish" ? "Publishing…" : "Publish"}</Button>
          <Button type="button" variant="ghost" size="icon-lg" className={styles.mobilePanelButton} aria-label="Open inspector panel" onClick={() => setRightOpen(true)}><PanelRight size={17} /></Button>
        </div>
      </header>

      {message || error ? <p role={error ? "alert" : "status"} aria-live="polite" className={error ? styles.editorError : styles.editorMessage}>{error ?? message}</p> : null}

      {leftOpen || rightOpen ? <button type="button" className={styles.mobileBackdrop} aria-label="Close editor panels" onClick={() => { setLeftOpen(false); setRightOpen(false); }} /> : null}

      <div className={styles.workbench}>
        <aside className={`${styles.panel} ${styles.layersPanel} ${leftOpen ? styles.panelOpen : ""}`} data-panel-state={leftOpen ? "open" : "closed"} aria-label="Page layers">
          <div className={styles.panelHeader}>
            <div>
              <p className={styles.panelEyebrow}>Structure</p>
              <h2 className={styles.panelTitle}>Page layers</h2>
              <p className={styles.panelHint}>Select a layer to open its inspector.</p>
            </div>
            <Button type="button" variant="ghost" size="icon" className={styles.panelClose} aria-label="Close layers panel" onClick={() => setLeftOpen(false)}><X size={16} /></Button>
          </div>
          <div className={styles.panelScroll}>
            <Button type="button" variant={selectedRegion === null ? "secondary" : "ghost"} className={styles.pageLayerButton} onClick={() => { setSelectedRegion(null); setSelectedIndex(null); setRightOpen(true); }}>
              <span className={styles.layerIcon}><Settings2 size={14} /></span>
              <span className="min-w-0 flex-1 text-left"><span className="block text-xs font-bold">Page settings</span><span className={styles.layerMeta}>Title, route & type</span></span>
              <ChevronRight size={14} aria-hidden="true" />
            </Button>
            <div className={styles.layerSectionLabel}><span>Page structure</span><span className="font-[var(--font-dm-mono)] tabular-nums">{String(sections.length).padStart(2, "0")}</span></div>
            <div className="space-y-1.5" aria-label="Page sections">
              {sections.map((section, index) => (
                <Button key={`${section.__component}-${index}`} type="button" variant="ghost" onClick={() => selectRegion({ kind: "page-section", sectionIndex: index })} aria-current={selectedIndex === index ? "true" : undefined} className={`${styles.layerButton} ${selectedIndex === index ? styles.layerButtonSelected : ""}`}>
                  <span className={styles.layerNumber}>{String(index + 1).padStart(2, "0")}</span>
                  <span className="min-w-0 flex-1 text-left"><span className="block truncate text-xs font-bold">{sectionLabel(section.__component)}</span><span className={styles.layerMeta}>{sectionSummary(section)}</span></span>
                  <ChevronRight size={14} aria-hidden="true" />
                </Button>
              ))}
            </div>
            {!sections.length ? <div className={styles.emptyLayers}><Layers3 size={18} aria-hidden="true" /><p>Start with a block</p><span>Add your first section below.</span></div> : null}
            <div className={styles.addBlock}>
              <Select value={newSectionType} onValueChange={setNewSectionType}>
                <SelectTrigger aria-label="Block type" className="h-9 min-w-0 flex-1 border-0 bg-transparent shadow-none"><SelectValue /></SelectTrigger>
                <SelectContent>{SECTION_TYPES.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
              </Select>
              <Button type="button" variant="outline" onClick={addSection} className="min-h-9 shrink-0 px-3 text-xs"><Plus size={14} aria-hidden="true" />Add</Button>
            </div>
            <div className={styles.layerSectionLabel}><span>Site chrome</span><span aria-hidden="true">•••</span></div>
            <Button type="button" variant={selectedRegion?.kind === "site-header" ? "secondary" : "ghost"} className={styles.layerButton} onClick={() => selectRegion({ kind: "site-header" })}><span className={styles.layerIcon}><PanelLeft size={14} /></span><span className="flex-1 text-left text-xs font-bold">Site header</span><ChevronRight size={14} aria-hidden="true" /></Button>
            <Button type="button" variant={selectedRegion?.kind === "site-footer" ? "secondary" : "ghost"} className={styles.layerButton} onClick={() => selectRegion({ kind: "site-footer" })}><span className={styles.layerIcon}><PanelRight size={14} /></span><span className="flex-1 text-left text-xs font-bold">Site footer</span><ChevronRight size={14} aria-hidden="true" /></Button>
          </div>
        </aside>

        <main className={styles.canvasPane} aria-label="Live draft preview">
          <div className={styles.canvasHeader}>
            <div>
              <p className={styles.panelEyebrow}>Canvas</p>
              <h2 className={styles.canvasTitle}>Live draft preview</h2>
            </div>
            <span className={styles.canvasStatus}><span aria-hidden="true" />Private draft</span>
          </div>
          {livePreview ? (
            <DesktopPreviewCanvas viewport={viewport} onViewportChange={setViewport}>
              <EditorSitePreview data={livePreview} siteRootPath={`/${siteSlug}`} selectedRegion={selectedRegion} onSelect={selectRegion} />
            </DesktopPreviewCanvas>
          ) : (
            <div className={styles.previewUnavailable}><Layers3 size={22} aria-hidden="true" /><p>Draft preview unavailable</p><span>Your block edits are still safe. Save the draft, then reload to reconnect the preview.</span></div>
          )}
        </main>

        <aside className={`${styles.panel} ${styles.inspectorPanel} ${rightOpen ? styles.panelOpen : ""}`} data-panel-state={rightOpen ? "open" : "closed"} aria-label="Editor inspector">
          <div className={styles.panelHeader}>
            <div>
              <p className={styles.panelEyebrow}>{selectedSection ? "Selected layer" : selectedRegion ? "Site-wide region" : "Page"}</p>
              <h2 className={styles.panelTitle}>{selectedSection ? sectionLabel(selectedSection.__component) : selectedRegion?.kind === "site-header" ? "Site header" : selectedRegion?.kind === "site-footer" ? "Site footer" : "Page settings"}</h2>
              <p className={styles.panelHint}>{selectedSection ? "Edit content and presentation in context." : selectedRegion ? "This region is managed separately." : "Keep the route and page identity close at hand."}</p>
            </div>
            <Button type="button" variant="ghost" size="icon" className={styles.panelClose} aria-label="Close inspector panel" onClick={() => setRightOpen(false)}><X size={16} /></Button>
          </div>
          <div className={styles.panelScroll}>
            {selectedSection ? (
              <SectionEditor section={selectedSection} selectedRegion={selectedRegion} index={selectedIndex ?? 0} total={sections.length} onChange={(field, value) => updateSection(selectedIndex ?? 0, field, value)} onMove={moveSelectedSection} onRemove={removeSelectedSection} onItemChange={(field, itemIndex, itemField, value) => updateSectionItem(selectedIndex ?? 0, field, itemIndex, itemField, value)} onItemAdd={(field, value) => addSectionItem(selectedIndex ?? 0, field, value)} onItemRemove={(field, itemIndex) => removeSectionItem(selectedIndex ?? 0, field, itemIndex)} />
            ) : selectedRegion?.kind === "site-header" || selectedRegion?.kind === "site-footer" ? (
              <SiteRegionInspector kind={selectedRegion.kind} />
            ) : (
              <Card className="p-5">
                <div className="mb-5 flex items-center gap-3">
                  <span className={styles.inspectorIcon}><Settings2 size={16} /></span>
                  <div><p className="text-sm font-bold text-[var(--dashboard-fg)]">Page identity</p><p className="mt-1 text-xs text-[var(--dashboard-muted)]">These changes update the draft immediately.</p></div>
                </div>
                <div className="space-y-4">
                  <TextField label="Title" value={title} onChange={(value) => { markDirty(); setTitle(value); }} />
                  <TextField label="Path" value={path} onChange={(value) => { markDirty(); setPath(value); }} hint="Use / for the homepage." />
                  <SelectField label="Page type" value={pageType} onChange={(value) => { markDirty(); setPageType(value); }} options={[{ value: "home", label: "Home" }, { value: "landing", label: "Landing" }, { value: "listing", label: "Listing" }, { value: "about", label: "About" }, { value: "contact", label: "Contact" }]} />
                </div>
              </Card>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
