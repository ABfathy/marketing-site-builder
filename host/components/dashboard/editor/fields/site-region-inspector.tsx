"use client";

import { Card } from "@/components/ui/card";
import type { DashboardMediaAsset } from "@/lib/dashboard/types";
import type { CmsImage, CmsSite } from "@/lib/cms/types";
import { asRecord, booleanValue, PRESENTATION_OPTIONS, stringValue } from "@/lib/dashboard/editor/section-config";
import { MediaField } from "./media-field";
import { SelectField, ToggleField } from "./field-controls";

export function SiteRegionInspector({
  kind,
  site,
  onChange,
  mediaAssets,
  onMediaUpload,
  onMediaRefresh,
}: {
  kind: 'site-header' | 'site-footer'
  site: CmsSite | null
  onChange: (
    scope: 'navigation' | 'footer' | 'site',
    field: string,
    value: unknown,
  ) => void
  mediaAssets: DashboardMediaAsset[]
  onMediaUpload: (file: File) => Promise<CmsImage | null>
  onMediaRefresh: () => Promise<void>
}) {
  const title = kind === 'site-header' ? 'Site header' : 'Site footer'
  const navigation = asRecord(site?.navigation)
  const footer = asRecord(site?.footer)
  return (
    <Card className="min-w-0 overflow-hidden">
      <div className="border-b border-[var(--dashboard-border)] p-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--dashboard-accent)]">
          Site shell
        </p>
        <h3 className="mt-2 text-lg font-bold tracking-[-0.03em] text-[var(--dashboard-fg)]">
          {title}
        </h3>
        <p className="mt-2 text-sm leading-6 text-[var(--dashboard-muted-strong)]">
          These visual settings are saved with the site draft and appear in the
          live preview immediately.
        </p>
      </div>
      <div className="min-w-0 space-y-5 p-5">
        {kind === 'site-header' ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                label="Header layout"
                value={stringValue(navigation.variant) || 'standard'}
                onChange={(value) => onChange('navigation', 'variant', value)}
                options={[
                  { value: 'standard', label: 'Standard' },
                  { value: 'pill', label: 'Pill' },
                  { value: 'compact', label: 'Compact' },
                ]}
                required
              />
              <SelectField
                label="Presentation"
                value={stringValue(navigation.presentation) || 'standard'}
                onChange={(value) =>
                  onChange('navigation', 'presentation', value)
                }
                options={PRESENTATION_OPTIONS}
                required
              />
              <SelectField
                label="Brand mark"
                value={stringValue(navigation.brandMark) || 'plain'}
                onChange={(value) => onChange('navigation', 'brandMark', value)}
                options={[
                  { value: 'plain', label: 'Plain' },
                  { value: 'accent-dots', label: 'Accent dots' },
                ]}
                required
              />
              <SelectField
                label="Link alignment"
                value={stringValue(navigation.linksAlignment) || 'center'}
                onChange={(value) =>
                  onChange('navigation', 'linksAlignment', value)
                }
                options={[
                  { value: 'left', label: 'Left' },
                  { value: 'center', label: 'Center' },
                  { value: 'right', label: 'Right' },
                ]}
                required
              />
            </div>
            <ToggleField
              label="Accent rule"
              checked={booleanValue(navigation.accentRule)}
              onChange={(value) => onChange('navigation', 'accentRule', value)}
            />
            <MediaField
              label="Site logo"
              value={site?.logo}
              assets={mediaAssets}
              onChange={(value) => onChange('site', 'logo', value)}
              onUpload={onMediaUpload}
              onRefresh={onMediaRefresh}
            />
            <MediaField
              label="Favicon"
              value={site?.favicon}
              assets={mediaAssets}
              onChange={(value) => onChange('site', 'favicon', value)}
              onUpload={onMediaUpload}
              onRefresh={onMediaRefresh}
            />
          </>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Presentation"
              value={stringValue(footer.presentation) || 'standard'}
              onChange={(value) => onChange('footer', 'presentation', value)}
              options={PRESENTATION_OPTIONS}
              required
            />
            <SelectField
              label="Brand mark"
              value={stringValue(footer.brandMark) || 'plain'}
              onChange={(value) => onChange('footer', 'brandMark', value)}
              options={[
                { value: 'plain', label: 'Plain' },
                { value: 'accent-dot', label: 'Accent dot' },
              ]}
              required
            />
            <SelectField
              label="Note placement"
              value={stringValue(footer.notePlacement) || 'intro'}
              onChange={(value) => onChange('footer', 'notePlacement', value)}
              options={[
                { value: 'intro', label: 'Intro' },
                { value: 'bottom', label: 'Bottom' },
              ]}
              required
            />
          </div>
        )}
      </div>
    </Card>
  )
}
