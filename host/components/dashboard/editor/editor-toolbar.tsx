"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Check, CalendarClock, ChevronDown, ChevronLeft, ExternalLink, PanelLeft, PanelRight, Save, Settings2, X } from "lucide-react";
import type { DashboardPageSchedule } from "@/lib/dashboard/types";
import type { SiteLocale } from "@/lib/site/locale";
import type { EditorAction, EditorMobileMode } from "@/lib/dashboard/editor/types";
import styles from "./page-editor.module.css";
import { DashboardThemeToggle } from "@/components/dashboard/shell/dashboard-theme-toggle";
import { setDashboardTheme, useDashboardTheme } from "@/components/dashboard/shell/dashboard-theme";

export function EditorToolbar({
  organizationSlug,
  siteSlug,
  title,
  path,
  locale,
  dirty,
  siteDirty,
  mobileMode,
  hasPublished,
  publicPath,
  pageSettingsActive,
  pendingAction,
  schedule,
  onOpenLayers,
  onCloseLayers,
  onOpenInspector,
  onCloseInspector,
  onMobileModeChange,
  onLocaleChange,
  onOpenPageSettings,
  onSave,
  onPublish,
  onOpenSchedule,
  onCancelSchedule,
  publishBlockedBy,
}: {
  organizationSlug: string;
  siteSlug: string;
  title: string;
  path: string;
  locale: SiteLocale;
  dirty: boolean;
  siteDirty: boolean;
  mobileMode: EditorMobileMode;
  hasPublished: boolean;
  publicPath: string;
  pageSettingsActive: boolean;
  pendingAction: EditorAction | null;
  schedule: DashboardPageSchedule | null;
  onOpenLayers: () => void;
  onCloseLayers: () => void;
  onOpenInspector: () => void;
  onCloseInspector: () => void;
  onMobileModeChange: (mode: EditorMobileMode) => void;
  onLocaleChange: (locale: SiteLocale) => void;
  onOpenPageSettings: () => void;
  onSave: () => void;
  onPublish: () => void;
  onOpenSchedule: () => void;
  onCancelSchedule: () => void;
  publishBlockedBy: Array<{ descriptor: { label: string }; lock: { ownerName: string } }>;
}) {
  const theme = useDashboardTheme();

  return (
      <header className={styles.toolbar}>
        <div className={styles.toolbarMain}>
          <Link
            href={`/organizations/${organizationSlug}/sites/${siteSlug}`}
            className={styles.backLink}
            aria-label="Back to site pages"
          >
            <ChevronLeft size={16} aria-hidden="true" />
            <span className="hidden sm:inline">Pages</span>
          </Link>
          <span className={styles.toolbarDivider} aria-hidden="true" />
          <span className={styles.toolbarIcon} aria-hidden="true">
            <PanelLeft size={17} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className={styles.toolbarTitle}>{title}</h1>
              <span className={dirty || siteDirty ? styles.statusDirty : styles.statusClean}>
                {dirty || siteDirty ? 'Unsaved changes' : 'Draft up to date'}
              </span>
            </div>
            <p className={styles.toolbarMeta}>
              {path} <span aria-hidden="true">·</span>{' '}
              {locale === 'ar' ? 'Arabic draft' : 'English draft'}
            </p>
          </div>
        </div>
        <div className={styles.toolbarActions}>
          <DashboardThemeToggle theme={theme} onThemeChange={setDashboardTheme} />
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className={styles.mobilePanelButton}
            aria-label="Open layers panel"
            onClick={() => onOpenLayers()}
          >
            <PanelLeft size={17} aria-hidden="true" />
          </Button>
          <div
            className={styles.mobileModeToggle}
            role="group"
            aria-label="Mobile editor mode"
          >
            <Button
              type="button"
              size="sm"
              variant={mobileMode === 'edit' ? 'secondary' : 'ghost'}
              onClick={() => {
                onMobileModeChange('edit')
                onOpenInspector()
              }}
            >
              Edit
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mobileMode === 'preview' ? 'secondary' : 'ghost'}
              onClick={() => {
                onMobileModeChange('preview')
                onCloseInspector()
                onCloseLayers()
              }}
            >
              Preview
            </Button>
          </div>
          <Select
            value={locale}
            onValueChange={(value) => void onLocaleChange(value as SiteLocale)}
            disabled={Boolean(pendingAction)}
          >
            <SelectTrigger
              aria-label="Editing language"
              className={styles.localeSelect}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="en">EN · English</SelectItem>
              <SelectItem value="ar">العربية</SelectItem>
            </SelectContent>
          </Select>
          {hasPublished ? (
            <Link
              href={publicPath}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.previewLink}
            >
              <ExternalLink size={14} aria-hidden="true" />
              Open published
            </Link>
          ) : null}
          <Button
            type="button"
            variant={pageSettingsActive ? 'secondary' : 'ghost'}
            className={styles.pageSettingsButton}
            onClick={onOpenPageSettings}
          >
            <Settings2 size={15} aria-hidden="true" />
            <span className="hidden sm:inline">Page</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={Boolean(pendingAction)}
            className={styles.saveButton}
            onClick={() => void onSave()}
          >
            <Save size={14} aria-hidden="true" />
            {pendingAction === 'save' ? 'Saving…' : 'Save'}
          </Button>
          <div className={styles.publishGroup}>
            <Button
              type="button"
              disabled={Boolean(pendingAction) || publishBlockedBy.length > 0}
              title={publishBlockedBy.length ? 'Publishing is paused while another editor is active.' : undefined}
              className={styles.publishButton}
              onClick={() => void onPublish()}
            >
              <Check size={14} aria-hidden="true" />
              {pendingAction === 'publish' ? 'Publishing…' : 'Publish now'}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  disabled={Boolean(pendingAction) || publishBlockedBy.length > 0}
                  title={publishBlockedBy.length ? 'Publishing is paused while another editor is active.' : undefined}
                  className={styles.publishMenuButton}
                  aria-label="More publish options"
                >
                  <ChevronDown size={14} aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className={styles.publishMenuContent}>
                <DropdownMenuItem onSelect={() => onOpenSchedule()}>
                  <CalendarClock size={15} aria-hidden="true" />
                  {schedule?.status === 'scheduled' ? 'Change scheduled time' : 'Schedule publish…'}
                </DropdownMenuItem>
                {schedule?.status === 'scheduled' ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => void onCancelSchedule()}>
                      <X size={15} aria-hidden="true" />
                      Cancel scheduled publish
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className={styles.mobilePanelButton}
            aria-label="Open inspector panel"
            onClick={() => onOpenInspector()}
          >
            <PanelRight size={17} aria-hidden="true" />
          </Button>
        </div>
      </header>
  )
}
