'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { DashboardEditLock } from '@/lib/dashboard/types'
import type { EditorLockDescriptor, EditorLockResource } from '@/lib/dashboard/editor/locks'
import { isLockActive, lockMapKey, reconcileLockOwnership } from '@/lib/dashboard/editor/locks'
import type { SiteLocale } from '@/lib/site/locale'

type LockErrorPayload = {
  code?: string
  message?: string
  ownerName?: string
  regionKey?: string
  expiresAt?: string | null
}

type JsonObject = Record<string, unknown>

function asObject(value: unknown): JsonObject {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as JsonObject : {}
}

function errorPayload(payload: unknown): LockErrorPayload | undefined {
  const error = asObject(asObject(payload).error)
  return Object.keys(error).length ? {
    code: typeof error.code === 'string' ? error.code : undefined,
    message: typeof error.message === 'string' ? error.message : undefined,
    ownerName: typeof error.ownerName === 'string' ? error.ownerName : undefined,
    regionKey: typeof error.regionKey === 'string' ? error.regionKey : undefined,
    expiresAt: typeof error.expiresAt === 'string' ? error.expiresAt : null,
  } : undefined
}

function errorMessage(payload: unknown, fallback: string): string {
  const root = asObject(payload)
  const error = root.error
  return errorPayload(payload)?.message
    || (typeof error === 'string' ? error : fallback)
}

function lockFromPayload(payload: unknown): DashboardEditLock | undefined {
  const value = asObject(asObject(payload).data)
  return typeof value.regionKey === 'string' ? value as DashboardEditLock : undefined
}

function locksFromPayload(payload: unknown): DashboardEditLock[] {
  const data = asObject(payload).data
  return Array.isArray(data) ? data.filter((value): value is DashboardEditLock => Boolean(value && typeof value === 'object')) : []
}

async function payloadFor(response: Response): Promise<unknown> {
  return response.json().catch(() => null)
}

function lockError(payload: unknown, fallback: string): Error & { payload?: LockErrorPayload } {
  const error = new Error(errorMessage(payload, fallback)) as Error & { payload?: LockErrorPayload }
  error.payload = errorPayload(payload)
  return error
}

export function useEditorLocks({
  pageEndpoint,
  siteEndpoint,
  locale,
  currentUserId,
  onError,
}: {
  pageEndpoint: string
  siteEndpoint: string
  locale: SiteLocale
  currentUserId: number
  onError: (message: string) => void
}) {
  const ownedRef = useRef(new Map<string, DashboardEditLock>())
  const onErrorRef = useRef(onError)
  const [locks, setLocks] = useState<DashboardEditLock[]>([])

  useEffect(() => {
    onErrorRef.current = onError
  }, [onError])

  const endpoints = useCallback((resourceType: EditorLockResource) => (
    resourceType === 'page' ? pageEndpoint : siteEndpoint
  ), [pageEndpoint, siteEndpoint])

  const refresh = useCallback(async () => {
    try {
      const [pageResponse, siteResponse] = await Promise.all([
        fetch(`${pageEndpoint}?locale=${locale}`, { cache: 'no-store' }),
        fetch(`${siteEndpoint}?locale=${locale}`, { cache: 'no-store' }),
      ])
      const [pagePayload, sitePayload] = await Promise.all([
        payloadFor(pageResponse),
        payloadFor(siteResponse),
      ])
      if (!pageResponse.ok || !siteResponse.ok) return
      const serverLocks = [...locksFromPayload(pagePayload), ...locksFromPayload(sitePayload)]
      const reconciled = reconcileLockOwnership(serverLocks, ownedRef.current, currentUserId)
      ownedRef.current = reconciled.owned
      setLocks(reconciled.locks)
    } catch {
      // Presence is advisory. The save endpoint remains authoritative if a poll fails.
    }
  }, [currentUserId, locale, pageEndpoint, siteEndpoint])

  useEffect(() => {
    void refresh()
    const interval = window.setInterval(() => void refresh(), 5_000)
    return () => window.clearInterval(interval)
  }, [refresh])

  const heartbeat = useCallback(async () => {
    const entries = [...ownedRef.current.entries()]
    await Promise.all(entries.map(async ([key, lock]) => {
      const response = await fetch(endpoints(lock.resourceType), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: { locale: lock.locale, regionKey: lock.regionKey } }),
      })
      const payload = await payloadFor(response)
      if (!response.ok) {
        ownedRef.current.delete(key)
        setLocks((current) => current.filter((entry) => lockMapKey(entry.resourceType, entry.regionKey) !== key))
        if (response.status === 423) onErrorRef.current(errorMessage(payload, 'Your editing lock expired. Reacquire the region before saving.'))
        return
      }
      const nextLock = lockFromPayload(payload)
      if (nextLock) {
        ownedRef.current.set(key, { ...nextLock, owned: true })
        setLocks((current) => current.map((entry) => lockMapKey(entry.resourceType, entry.regionKey) === key
          ? { ...nextLock, owned: true }
          : entry))
      }
    }))
  }, [endpoints])

  useEffect(() => {
    const interval = window.setInterval(() => void heartbeat(), 20_000)
    return () => window.clearInterval(interval)
  }, [heartbeat])

  const ensureLock = useCallback(async (descriptor: EditorLockDescriptor): Promise<boolean> => {
    const key = lockMapKey(descriptor.resourceType, descriptor.regionKey)
    const owned = ownedRef.current.get(key)
    if (owned?.ownerUserId === currentUserId && isLockActive(owned)) return true

    const known = locks.find((lock) => lockMapKey(lock.resourceType, lock.regionKey) === key)
    if (known && known.ownerUserId !== currentUserId && isLockActive(known)) {
      onErrorRef.current(`${known.ownerName || 'Another editor'} is editing ${descriptor.label}.`)
      return false
    }

    try {
      const response = await fetch(endpoints(descriptor.resourceType), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: { locale, regionKey: descriptor.regionKey } }),
      })
      const payload = await payloadFor(response)
      if (!response.ok) throw lockError(payload, `Unable to lock ${descriptor.label}.`)
      const nextLock = lockFromPayload(payload)
      if (!nextLock) throw new Error(`Unable to lock ${descriptor.label}.`)
      ownedRef.current.set(key, { ...nextLock, owned: true })
      setLocks((current) => [
        ...current.filter((entry) => lockMapKey(entry.resourceType, entry.regionKey) !== key),
        { ...nextLock, owned: true },
      ])
      return true
    } catch (cause) {
      const error = cause as Error & { payload?: LockErrorPayload }
      onErrorRef.current(error.message || `Unable to lock ${descriptor.label}.`)
      return false
    }
  }, [currentUserId, endpoints, locale, locks])

  const release = useCallback(async (descriptor: EditorLockDescriptor) => {
    const key = lockMapKey(descriptor.resourceType, descriptor.regionKey)
    const lock = ownedRef.current.get(key) ?? locks.find((entry) => lockMapKey(entry.resourceType, entry.regionKey) === key)
    if (!lock || lock.ownerUserId !== currentUserId) return
    ownedRef.current.delete(key)
    setLocks((current) => current.filter((entry) => lockMapKey(entry.resourceType, entry.regionKey) !== key))
    await fetch(endpoints(descriptor.resourceType), {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: { locale: lock.locale, regionKey: descriptor.regionKey } }),
      keepalive: true,
    }).catch(() => undefined)
  }, [currentUserId, endpoints, locks])

  const releaseAll = useCallback(async () => {
    const entries = [...ownedRef.current.values()]
    ownedRef.current.clear()
    setLocks((current) => current.filter((entry) => entry.ownerUserId !== currentUserId))
    await Promise.all(entries.map((lock) => fetch(endpoints(lock.resourceType), {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: { locale: lock.locale, regionKey: lock.regionKey } }),
      keepalive: true,
    }).catch(() => undefined)))
  }, [currentUserId, endpoints])

  const getLock = useCallback((resourceType: EditorLockResource, regionKey: string) => {
    const lock = locks.find((entry) => entry.resourceType === resourceType && entry.regionKey === regionKey)
    return lock && isLockActive(lock) ? lock : null
  }, [locks])

  const isLockedByOther = useCallback((descriptor: EditorLockDescriptor) => {
    const lock = getLock(descriptor.resourceType, descriptor.regionKey)
    return Boolean(lock && lock.ownerUserId !== currentUserId && isLockActive(lock))
  }, [currentUserId, getLock])

  return {
    locks,
    currentUserId,
    ensureLock,
    release,
    releaseAll,
    getLock,
    isLockedByOther,
  }
}
