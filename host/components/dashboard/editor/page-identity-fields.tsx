"use client";

import { Card } from "@/components/ui/card";
import { Settings2 } from "lucide-react";
import type { SetStateAction } from "react";
import type { DashboardMediaAsset } from "@/lib/dashboard/types";
import type { DashboardSeoDraft } from "@/lib/dashboard/types";
import type { CmsImage } from "@/lib/cms/types";
import type { ValidationIssue } from "@/lib/dashboard/editor-validation";
import { MediaField } from "./fields/media-field";
import { SelectField, TextAreaField, TextField, ToggleField } from "./fields/field-controls";
import { stringValue } from "@/lib/dashboard/editor/section-config";
import styles from "./page-editor.module.css";

export function PageIdentityFields({
  title,
  path,
  pageType,
  seo,
  validationIssues,
  mediaAssets,
  onMarkDirty,
  onTitleChange,
  onPathChange,
  onPageTypeChange,
  onSeoChange,
  onMediaUpload,
  onMediaRefresh,
}: {
  title: string;
  path: string;
  pageType: string;
  seo: DashboardSeoDraft | null;
  validationIssues: ValidationIssue[];
  mediaAssets: DashboardMediaAsset[];
  onMarkDirty: () => void;
  onTitleChange: (value: string) => void;
  onPathChange: (value: string) => void;
  onPageTypeChange: (value: string) => void;
  onSeoChange: (value: SetStateAction<DashboardSeoDraft | null>) => void;
  onMediaUpload: (file: File) => Promise<CmsImage | null>;
  onMediaRefresh: () => Promise<void>;
}) {
  const markDirty = onMarkDirty;
  const setTitle = onTitleChange;
  const setPath = onPathChange;
  const setPageType = onPageTypeChange;
  const setSeo = onSeoChange;
  const uploadMedia = onMediaUpload;
  const refreshMedia = onMediaRefresh;

  return (
              <Card className="p-5">
                <div className="mb-5 flex items-center gap-3">
                  <span className={styles.inspectorIcon}>
                    <Settings2 size={16} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-[var(--dashboard-fg)]">
                      Page identity
                    </p>
                    <p className="mt-1 text-xs text-[var(--dashboard-muted)]">
                      Changes stay local until you save the draft.
                    </p>
                  </div>
                </div>
                <div className="space-y-4">
                  <TextField
                    label="Title"
                    id="editor-title"
                    value={title}
                    onChange={(value) => {
                      markDirty()
                      setTitle(value)
                    }}
                    required
                    error={
                      validationIssues.find(
                        (issue) => issue.path === 'editor-title',
                      )?.message
                    }
                  />
                  <TextField
                    label="Path"
                    id="editor-path"
                    value={path}
                    onChange={(value) => {
                      markDirty()
                      setPath(value)
                    }}
                    hint="Use / for the homepage."
                    required
                    error={
                      validationIssues.find(
                        (issue) => issue.path === 'editor-path',
                      )?.message
                    }
                  />
                  <SelectField
                    label="Page type"
                    id="editor-page-type"
                    value={pageType}
                    onChange={(value) => {
                      markDirty()
                      setPageType(value)
                    }}
                    options={[
                      { value: 'home', label: 'Home' },
                      { value: 'landing', label: 'Landing' },
                      { value: 'listing', label: 'Listing' },
                      { value: 'about', label: 'About' },
                      { value: 'contact', label: 'Contact' },
                    ]}
                    required
                    error={
                      validationIssues.find(
                        (issue) => issue.path === 'editor-page-type',
                      )?.message
                    }
                  />
                  <div className="border-t border-[var(--dashboard-border)] pt-5">
                    <div className="mb-4">
                      <p className="text-sm font-bold text-[var(--dashboard-fg)]">
                        Search preview
                      </p>
                      <p className="mt-1 text-xs leading-5 text-[var(--dashboard-muted)]">
                        Optional component; both text fields are required when
                        enabled.
                      </p>
                    </div>
                    <ToggleField
                      label="Enable SEO"
                      checked={Boolean(seo)}
                      onChange={(enabled) => {
                        markDirty()
                        setSeo((current) =>
                          enabled
                            ? (current ?? {
                                metaTitle: '',
                                metaDescription: '',
                                shareImage: null,
                              })
                            : null,
                        )
                      }}
                    />
                    {seo ? (
                      <div className="mt-4 space-y-4">
                        <TextField
                          label="Meta title"
                          id="editor-meta-title"
                          value={stringValue(seo.metaTitle)}
                          onChange={(value) => {
                            markDirty()
                            setSeo((current) =>
                              current ? { ...current, metaTitle: value } : current,
                            )
                          }}
                          required
                          error={
                            validationIssues.find(
                              (issue) => issue.path === 'editor-meta-title',
                            )?.message
                          }
                        />
                        <TextAreaField
                          label="Meta description"
                          id="editor-meta-description"
                          value={stringValue(seo.metaDescription)}
                          onChange={(value) => {
                            markDirty()
                            setSeo((current) =>
                              current
                                ? { ...current, metaDescription: value }
                                : current,
                            )
                          }}
                          required
                          error={
                            validationIssues.find(
                              (issue) =>
                                issue.path === 'editor-meta-description',
                            )?.message
                          }
                        />
                        <MediaField
                          label="Share image"
                          value={seo.shareImage}
                          assets={mediaAssets}
                          onChange={(value) => {
                            markDirty()
                            setSeo((current) =>
                              current ? { ...current, shareImage: value } : current,
                            )
                          }}
                          onUpload={uploadMedia}
                          onRefresh={refreshMedia}
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              </Card>
  )
}
