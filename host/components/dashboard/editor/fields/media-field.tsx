"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { DashboardMediaAsset } from "@/lib/dashboard/types";
import type { CmsImage } from "@/lib/cms/types";
import { asRecord } from "@/lib/dashboard/editor/section-config";
import { FieldLabel, useEditorFieldId } from "./field-controls";
import styles from "../page-editor.module.css";

export function MediaField({
  label,
  value,
  assets,
  required = false,
  onChange,
  onUpload,
  onRefresh,
  id: explicitId,
}: {
  label: string
  value: unknown
  assets: DashboardMediaAsset[]
  required?: boolean
  onChange: (value: CmsImage | null) => void
  onUpload: (file: File) => Promise<CmsImage | null>
  onRefresh: () => Promise<void>
  id?: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const id = useEditorFieldId(explicitId)
  const image = asRecord(value) as CmsImage
  const selectedId = String(image.documentId ?? image.id ?? '')
  const [uploading, setUploading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState<string | null>(null)

  async function handleFile(file: File | undefined) {
    if (!file) return
    setUploading(true)
    try {
      const uploaded = await onUpload(file)
      if (uploaded) onChange(uploaded)
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  async function handleRefresh() {
    setRefreshing(true)
    setRefreshError(null)
    try {
      await onRefresh()
    } catch (cause) {
      setRefreshError(cause instanceof Error ? cause.message : 'Unable to load media assets.')
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>
        <FieldLabel label={label} required={required} />
      </Label>
      <div className={styles.mediaField}>
        <div className={styles.mediaPreview}>
          {image.url ? (
            <Image
              src={image.url}
              alt={image.alternativeText || label}
              width={320}
              height={180}
              unoptimized
            />
          ) : (
            <span>No image selected</span>
          )}
        </div>
        <div className={styles.mediaControls}>
          <select
            id={id}
            name={id}
            value={selectedId}
            onChange={(event) =>
              onChange(
                assets.find(
                  (asset) =>
                    String(asset.documentId ?? asset.id) === event.target.value,
                ) ?? null,
              )
            }
            aria-label={label}
            required={required}
          >
            <option value="">Choose an image</option>
            {assets.map((asset) => (
              <option
                key={String(asset.documentId ?? asset.id)}
                value={String(asset.documentId ?? asset.id)}
              >
                {asset.name || `Image ${asset.id}`}
              </option>
            ))}
          </select>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label={`Upload ${label}`}
            onChange={(event) => void handleFile(event.target.files?.[0])}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
            >
              {uploading ? 'Uploading…' : 'Upload'}
            </Button>
            {image.url && !required ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onChange(null)}
              >
                Clear
              </Button>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void handleRefresh()}
              disabled={refreshing}
            >
              {refreshing ? 'Refreshing…' : 'Refresh'}
            </Button>
          </div>
        </div>
      </div>
      {refreshError ? <p className="text-xs leading-5 text-[var(--dashboard-danger)]" role="alert">{refreshError}</p> : null}
    </div>
  )
}
