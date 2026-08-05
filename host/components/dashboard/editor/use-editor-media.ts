'use client'

import { useCallback, useEffect, useState } from 'react'
import type { CmsImage } from '@/lib/cms/types'
import type { DashboardMediaAsset } from '@/lib/dashboard/types'

export function useEditorMedia({
  mediaEndpoint,
  onError,
}: {
  mediaEndpoint: string
  onError: (message: string) => void
}) {
  const [mediaAssets, setMediaAssets] = useState<DashboardMediaAsset[]>([])

  const refreshMedia = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch(mediaEndpoint, { signal })
    const payload = await response.json().catch(() => null)
    if (!response.ok) {
      throw new Error(payload?.error?.message || payload?.error || 'Unable to load media assets.')
    }
    if (Array.isArray(payload?.data)) setMediaAssets(payload.data as DashboardMediaAsset[])
  }, [mediaEndpoint])

  useEffect(() => {
    const controller = new AbortController()
    fetch(mediaEndpoint, { signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json().catch(() => null)
        if (response.ok && Array.isArray(payload?.data)) {
          setMediaAssets(payload.data as DashboardMediaAsset[])
        }
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [mediaEndpoint])

  const uploadMedia = useCallback(async (file: File): Promise<CmsImage | null> => {
    const formData = new FormData()
    formData.append('files', file)
    const response = await fetch(mediaEndpoint, { method: 'POST', body: formData })
    const payload = await response.json().catch(() => null)
    if (!response.ok) {
      onError(payload?.error?.message || payload?.error || 'Unable to upload image.')
      return null
    }

    const uploaded = payload?.data as CmsImage | undefined
    if (uploaded) {
      setMediaAssets((current) => [
        uploaded,
        ...current.filter((asset) => String(asset.documentId ?? asset.id) !== String(uploaded.documentId ?? uploaded.id)),
      ])
    }
    return uploaded ?? null
  }, [mediaEndpoint, onError])

  return { mediaAssets, refreshMedia, uploadMedia }
}
