'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { DashboardEditLock } from '@/lib/dashboard/types'
import type { EditorLockDescriptor, EditorLockResource } from '@/lib/dashboard/editor/locks'
import {
  chunkEditorLockEntries,
  EDITOR_LOCK_HEARTBEAT_BATCH_SIZE,
  enqueueEditorLockBatchMutation,
  enqueueEditorLockMutation,
  editorLockScopeKey,
  filterValidEditorLocks,
  findConflictingEditorLock,
  isLockActive,
  isValidEditorLockRegion,
  lockMapKey,
  lockReleaseEndpoint,
  reconcileLockOwnership,
} from '@/lib/dashboard/editor/locks'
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

function isEditLockConflict(payload: unknown): boolean {
  return errorPayload(payload)?.code === 'EDIT_LOCKED'
}

function locksFromCombinedPayload(payload: unknown): DashboardEditLock[] | undefined {
  const data = asObject(asObject(payload).data)
  if (!Array.isArray(data.page) || !Array.isArray(data.site)) return undefined
  const page = filterValidEditorLocks(data.page, 'page')
  const site = filterValidEditorLocks(data.site, 'site')
  return [...page, ...site]
}

function serverNowFromPayload(payload: unknown): number | undefined {
  const meta = asObject(asObject(payload).meta)
  const serverNow = typeof meta.serverNow === 'string' ? Date.parse(meta.serverNow) : NaN
  return Number.isFinite(serverNow) ? serverNow : undefined
}

function heartbeatResultFromPayload(payload: unknown): {
  renewed: DashboardEditLock[]
  expired: Array<{ resourceType: EditorLockResource; regionKey: string }>
  failed: Array<{ resourceType: EditorLockResource; regionKey: string }>
  serverNow?: number
} | undefined {
  const data = asObject(asObject(payload).data)
  if (!Array.isArray(data.renewed) || !Array.isArray(data.expired)) return undefined
  const expired = data.expired.flatMap((value) => {
    const entry = asObject(value)
    const resourceType = entry.resourceType
    const regionKey = entry.regionKey
    if ((resourceType !== 'page' && resourceType !== 'site')
      || !isValidEditorLockRegion(resourceType, regionKey)) return []
    return [{ resourceType: resourceType as EditorLockResource, regionKey }]
  })
  const failed = Array.isArray(data.failed) ? data.failed.flatMap((value) => {
    const entry = asObject(value)
    const resourceType = entry.resourceType
    const regionKey = entry.regionKey
    if ((resourceType !== 'page' && resourceType !== 'site')
      || !isValidEditorLockRegion(resourceType, regionKey)) return []
    return [{ resourceType: resourceType as EditorLockResource, regionKey }]
  }) : []
  return {
    renewed: filterValidEditorLocks(data.renewed),
    expired,
    failed,
    serverNow: typeof data.serverNow === 'string' && Number.isFinite(Date.parse(data.serverNow))
      ? Date.parse(data.serverNow)
      : undefined,
  }
}

function lockError(payload: unknown, fallback: string): Error & { payload?: LockErrorPayload } {
  const error = new Error(errorMessage(payload, fallback)) as Error & { payload?: LockErrorPayload }
  error.payload = errorPayload(payload)
  return error
}

type LeaseLock = DashboardEditLock & { leaseToken: string }

const LOCK_REFRESH_INTERVAL_MS = 15_000
const LOCK_HEARTBEAT_INTERVAL_MS = 20_000
const LOCK_REQUEST_TIMEOUT_MS = 8_000
const LOCK_MAX_BACKOFF_MS = 60_000
const LOCK_HEARTBEAT_MAX_BACKOFF_MS = 20_000
const LOCK_HEARTBEAT_RETRY_BASE_MS = 5_000
const LOCK_MIN_JITTER_MS = 250
const LOCK_POLL_JITTER_RATIO = 0.2
const LOCK_RESUME_MIN_DELAY_MS = 500
const LOCK_RESUME_MAX_DELAY_MS = 2_000

class LockRequestTimeoutError extends Error {
  constructor() {
    super('The editing lock request timed out.')
    this.name = 'LockRequestTimeoutError'
  }
}

function initialPollDelay(base: number): number {
  if (base <= 0) return 0
  return Math.max(LOCK_MIN_JITTER_MS, Math.floor(Math.random() * base))
}

function jitteredInterval(base: number): number {
  if (base <= 0) return 0
  const spread = Math.max(LOCK_MIN_JITTER_MS, Math.floor(base * LOCK_POLL_JITTER_RATIO))
  return Math.max(LOCK_MIN_JITTER_MS, base - spread + Math.floor(Math.random() * (spread * 2 + 1)))
}

function resumeDelay(): number {
  return LOCK_RESUME_MIN_DELAY_MS
    + Math.floor(Math.random() * (LOCK_RESUME_MAX_DELAY_MS - LOCK_RESUME_MIN_DELAY_MS + 1))
}

function isEditorDocumentHidden(): boolean {
  return document.visibilityState === 'hidden'
}

function backoffDelay(failureCount: number, base = LOCK_REFRESH_INTERVAL_MS, max = LOCK_MAX_BACKOFF_MS): number {
  const exponent = Math.min(Math.max(failureCount - 1, 0), 4)
  const cap = Math.min(max, base * (2 ** exponent))
  return Math.max(LOCK_MIN_JITTER_MS, Math.floor(Math.random() * cap))
}

async function requestWithDeadline(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = LOCK_REQUEST_TIMEOUT_MS,
): Promise<{ response: Response; payload: unknown }> {
  const controller = new AbortController()
  const parentSignal = init.signal
  const onAbort = () => controller.abort()
  if (parentSignal?.aborted) controller.abort()
  else parentSignal?.addEventListener('abort', onAbort, { once: true })
  let timedOut = false
  const timeout = window.setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  try {
    const response = await fetch(input, { ...init, signal: controller.signal })
    let payload: unknown
    try {
      payload = await response.json()
    } catch (error) {
      if (timedOut) throw new LockRequestTimeoutError()
      if (controller.signal.aborted) throw error
      payload = null
    }
    return { response, payload }
  } catch (error) {
    if (timedOut) throw new LockRequestTimeoutError()
    throw error
  } finally {
    window.clearTimeout(timeout)
    parentSignal?.removeEventListener('abort', onAbort)
  }
}

function hasLeaseToken(lock: DashboardEditLock | null | undefined): lock is LeaseLock {
  return typeof lock?.leaseToken === 'string' && lock.leaseToken.length > 0
}

function ownedLocksFromBatchPayload(payload: unknown): LeaseLock[] | undefined {
  const data = asObject(asObject(payload).data)
  if (!Array.isArray(data.locks)) return undefined
  return filterValidEditorLocks(data.locks)
    .filter(hasLeaseToken) as LeaseLock[]
}

async function releaseServerLock(
  endpoint: string,
  lock: LeaseLock,
  fallback: string,
): Promise<void> {
  const { response, payload } = await requestWithDeadline(lockReleaseEndpoint(endpoint), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      data: {
        locale: lock.locale,
        regionKey: lock.regionKey,
        leaseToken: lock.leaseToken,
      },
    }),
  })
  if (!response.ok) throw lockError(payload, fallback)
}

export function useEditorLocks({
  lockStateEndpoint,
  pageEndpoint,
  siteEndpoint,
  locale,
  currentUserId,
  onError,
}: {
  lockStateEndpoint: string
  pageEndpoint: string
  siteEndpoint: string
  locale: SiteLocale
  currentUserId: number
  onError: (message: string) => void
}) {
  const scopeKey = editorLockScopeKey(lockStateEndpoint, pageEndpoint, siteEndpoint, locale)
  const ownedRef = useRef(new Map<string, DashboardEditLock>())
  const mutationQueueRef = useRef(new Map<string, Promise<void>>())
  const releaseRequestedRef = useRef(new Set<string>())
  const operationVersionRef = useRef(new Map<string, number>())
  const mutationVersionRef = useRef(0)
  const scopeKeyRef = useRef(scopeKey)
  const scopeVersionRef = useRef(0)
  const refreshRequestRef = useRef(0)
  const refreshInFlightRef = useRef<Promise<boolean> | null>(null)
  const refreshFollowUpRef = useRef(false)
  const refreshRunnerRef = useRef<(() => Promise<boolean>) | null>(null)
  const refreshControllerRef = useRef<AbortController | null>(null)
  const heartbeatInFlightRef = useRef<Promise<boolean> | null>(null)
  const heartbeatControllerRef = useRef<AbortController | null>(null)
  const serverClockOffsetRef = useRef(0)
  const onErrorRef = useRef(onError)
  const [locks, setLocks] = useState<DashboardEditLock[]>([])

  useEffect(() => {
    onErrorRef.current = onError
  }, [onError])

  const endpoints = useCallback((resourceType: EditorLockResource) => (
    resourceType === 'page' ? pageEndpoint : siteEndpoint
  ), [pageEndpoint, siteEndpoint])

  const beginMutation = useCallback((key: string) => {
    const version = mutationVersionRef.current + 1
    mutationVersionRef.current = version
    operationVersionRef.current.set(key, version)
    return version
  }, [])

  const isCurrentOperation = useCallback((key: string, version: number) => (
    operationVersionRef.current.get(key) === version
  ), [])

  const isClientLockActive = useCallback((lock: DashboardEditLock | null | undefined) => (
    isLockActive(lock, Date.now() + serverClockOffsetRef.current)
  ), [])

  const refresh = useCallback(async (): Promise<boolean> => {
    const existing = refreshInFlightRef.current
    if (existing) {
      refreshFollowUpRef.current = true
      return existing
    }

    refreshFollowUpRef.current = false

    const requestId = refreshRequestRef.current + 1
    refreshRequestRef.current = requestId
    const mutationVersion = mutationVersionRef.current
    const scopeVersion = scopeVersionRef.current
    const controller = new AbortController()
    refreshControllerRef.current = controller
    const request = (async () => {
      try {
        const { response, payload } = await requestWithDeadline(
          `${lockStateEndpoint}?locale=${encodeURIComponent(locale)}`,
          { cache: 'no-store', signal: controller.signal },
        )
        if (
          controller.signal.aborted
          || scopeVersion !== scopeVersionRef.current
          || scopeKeyRef.current !== scopeKey
          || requestId !== refreshRequestRef.current
          || mutationVersion !== mutationVersionRef.current
          || !response.ok
        ) return false

        const serverLocks = locksFromCombinedPayload(payload)
        if (!serverLocks) return false
        const serverNow = serverNowFromPayload(payload)
        if (serverNow !== undefined) serverClockOffsetRef.current = serverNow - Date.now()
        const reconciled = reconcileLockOwnership(serverLocks, ownedRef.current, currentUserId)
        ownedRef.current = reconciled.owned
        setLocks(reconciled.locks)
        return true
      } catch {
        // Presence is advisory. The save endpoint remains authoritative if a poll fails.
        return false
      } finally {
        if (refreshControllerRef.current === controller) refreshControllerRef.current = null
      }
    })()
    refreshInFlightRef.current = request
    void request.then(() => undefined, () => undefined).then(() => {
      if (refreshInFlightRef.current !== request) return
      refreshInFlightRef.current = null
      const followUp = refreshFollowUpRef.current
      refreshFollowUpRef.current = false
      if (followUp && !isEditorDocumentHidden() && scopeKeyRef.current === scopeKey) {
        queueMicrotask(() => {
          void refreshRunnerRef.current?.()
        })
      }
    })
    return request
  }, [currentUserId, lockStateEndpoint, locale, scopeKey])

  useEffect(() => {
    refreshRunnerRef.current = refresh
    return () => {
      if (refreshRunnerRef.current === refresh) refreshRunnerRef.current = null
    }
  }, [refresh])

  useEffect(() => {
    let stopped = false
    let timer: number | null = null
    let failureCount = 0

    const schedule = (delay: number) => {
      if (stopped || isEditorDocumentHidden()) return
      if (timer !== null) window.clearTimeout(timer)
      timer = window.setTimeout(async () => {
        timer = null
        if (stopped || isEditorDocumentHidden()) return
        const succeeded = await refresh()
        if (stopped) return
        if (succeeded) failureCount = 0
        else failureCount += 1
        schedule(succeeded
          ? jitteredInterval(LOCK_REFRESH_INTERVAL_MS)
          : backoffDelay(failureCount))
      }, delay)
    }

    const onVisibilityChange = () => {
      if (isEditorDocumentHidden()) {
        if (timer !== null) window.clearTimeout(timer)
        timer = null
        refreshControllerRef.current?.abort()
        return
      }
      failureCount = 0
      schedule(resumeDelay())
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    schedule(initialPollDelay(LOCK_REFRESH_INTERVAL_MS))
    return () => {
      stopped = true
      if (timer !== null) window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      refreshControllerRef.current?.abort()
    }
  }, [refresh])

  const heartbeat = useCallback(async (): Promise<boolean> => {
    const existing = heartbeatInFlightRef.current
    if (existing) return existing

    const entries = [...ownedRef.current.entries()].filter(([, lock]) => (
      isValidEditorLockRegion(lock.resourceType, lock.regionKey) && hasLeaseToken(lock)
    ))
    if (!entries.length) return true

    const scopeVersion = scopeVersionRef.current
    const versions = new Map(entries.map(([key]) => [key, beginMutation(key)]))
    const keys = entries.map(([key]) => key)
    const controller = new AbortController()
    heartbeatControllerRef.current = controller
    const operation = enqueueEditorLockBatchMutation(mutationQueueRef.current, keys, async () => {
      const eligible = entries.filter(([key, lock]) => {
        const current = ownedRef.current.get(key)
        const version = versions.get(key)
        return version !== undefined
          && isCurrentOperation(key, version)
          && hasLeaseToken(current)
          && current.leaseToken === lock.leaseToken
      })
      if (!eligible.length) return true

      let expired = false
      let failed = false
      for (const batch of chunkEditorLockEntries(eligible, EDITOR_LOCK_HEARTBEAT_BATCH_SIZE)) {
        if (
          controller.signal.aborted
          || scopeVersion !== scopeVersionRef.current
          || scopeKeyRef.current !== scopeKey
        ) return false

        try {
          const { response, payload } = await requestWithDeadline(lockStateEndpoint, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              data: {
                locale: batch[0][1].locale,
                locks: batch.map(([, lock]) => ({
                  resourceType: lock.resourceType,
                  regionKey: lock.regionKey,
                  leaseToken: lock.leaseToken,
                })),
              },
            }),
          })
          if (!response.ok) {
            if (!controller.signal.aborted) {
              onErrorRef.current(errorMessage(payload, 'Unable to renew the editing locks.'))
            }
            return false
          }

          const result = heartbeatResultFromPayload(payload)
          if (!result) {
            onErrorRef.current('Unable to renew the editing locks. The server returned an unsupported response.')
            return false
          }
          if (result.serverNow !== undefined) {
            serverClockOffsetRef.current = result.serverNow - Date.now()
          }

          const sentByKey = new Map(batch.map(([key, lock]) => [key, lock]))
          const renewedByKey = new Map(
            result.renewed
              .filter((lock) => sentByKey.has(lockMapKey(lock.resourceType, lock.regionKey)) && hasLeaseToken(lock))
              .map((lock) => [lockMapKey(lock.resourceType, lock.regionKey), lock as LeaseLock]),
          )
          const expiredKeys = new Set(result.expired.map((lock) => lockMapKey(lock.resourceType, lock.regionKey)))
          const failedKeys = new Set(result.failed.map((lock) => lockMapKey(lock.resourceType, lock.regionKey)))

          for (const [key, sentLock] of batch) {
            const version = versions.get(key)
            if (version === undefined || !isCurrentOperation(key, version)) continue
            const current = ownedRef.current.get(key)
            if (!hasLeaseToken(current) || current.leaseToken !== sentLock.leaseToken) continue

            const renewed = renewedByKey.get(key)
            if (renewed) {
              const ownedLock = { ...renewed, owned: true }
              ownedRef.current.set(key, ownedLock)
              setLocks((currentLocks) => currentLocks.map((entry) => lockMapKey(entry.resourceType, entry.regionKey) === key
                ? ownedLock
                : entry))
            } else if (expiredKeys.has(key)) {
              expired = true
              ownedRef.current.delete(key)
              setLocks((currentLocks) => currentLocks.filter((entry) => lockMapKey(entry.resourceType, entry.regionKey) !== key))
            }
          }
          if (failedKeys.size) {
            failed = true
            onErrorRef.current('Some editing locks could not be renewed. They may expire if the connection is not restored.')
          }
        } catch {
          if (!controller.signal.aborted) {
            onErrorRef.current('Unable to renew an editing lock. The lock may expire if the connection is not restored.')
          }
          return false
        }
      }

      if (expired) onErrorRef.current('Your editing lock expired. Reacquire the region before saving.')
      return !failed
    })
    heartbeatInFlightRef.current = operation
    void operation.then(() => undefined, () => undefined).then(() => {
      if (heartbeatInFlightRef.current === operation) heartbeatInFlightRef.current = null
      if (heartbeatControllerRef.current === controller) heartbeatControllerRef.current = null
    })
    return operation
  }, [beginMutation, isCurrentOperation, lockStateEndpoint, scopeKey])

  useEffect(() => {
    let stopped = false
    let timer: number | null = null
    let failureCount = 0

    const schedule = (delay: number) => {
      if (stopped || isEditorDocumentHidden()) return
      if (timer !== null) window.clearTimeout(timer)
      timer = window.setTimeout(async () => {
        timer = null
        if (stopped || isEditorDocumentHidden()) return
        const succeeded = await heartbeat()
        if (stopped || isEditorDocumentHidden()) return
        if (succeeded) failureCount = 0
        else failureCount += 1
        schedule(succeeded
          ? jitteredInterval(LOCK_HEARTBEAT_INTERVAL_MS)
          : backoffDelay(failureCount, LOCK_HEARTBEAT_RETRY_BASE_MS, LOCK_HEARTBEAT_MAX_BACKOFF_MS))
      }, delay)
    }

    const onVisibilityChange = () => {
      if (isEditorDocumentHidden()) {
        if (timer !== null) window.clearTimeout(timer)
        timer = null
        heartbeatControllerRef.current?.abort()
        return
      }
      if (stopped) return
      failureCount = 0
      schedule(resumeDelay())
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    schedule(initialPollDelay(LOCK_HEARTBEAT_INTERVAL_MS))
    return () => {
      stopped = true
      if (timer !== null) window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      heartbeatControllerRef.current?.abort()
    }
  }, [heartbeat])

  const ensureLocks = useCallback(async (descriptors: EditorLockDescriptor[]): Promise<Map<string, DashboardEditLock>> => {
    if (scopeKeyRef.current !== scopeKey) return new Map()
    const uniqueDescriptors = [...new Map(descriptors.map((descriptor) => [
      lockMapKey(descriptor.resourceType, descriptor.regionKey),
      descriptor,
    ])).values()]
    const result = new Map<string, DashboardEditLock>()
    const pending: EditorLockDescriptor[] = []

    for (const descriptor of uniqueDescriptors) {
      if (!isValidEditorLockRegion(descriptor.resourceType, descriptor.regionKey)) continue
      const key = lockMapKey(descriptor.resourceType, descriptor.regionKey)
      releaseRequestedRef.current.delete(key)
      const owned = ownedRef.current.get(key)
      if (owned?.ownerUserId === currentUserId && isClientLockActive(owned) && hasLeaseToken(owned)) {
        result.set(key, owned)
        continue
      }
      const known = findConflictingEditorLock(
        descriptor,
        locks.filter((lock) => isClientLockActive(lock)),
      )
      if (known && known.ownerUserId !== currentUserId && isClientLockActive(known)) {
        onErrorRef.current(`${known.ownerName || 'Another editor'} is editing ${descriptor.label}.`)
        continue
      }
      pending.push(descriptor)
    }
    if (!pending.length) return result

    const versions = new Map(pending.map((descriptor) => {
      const key = lockMapKey(descriptor.resourceType, descriptor.regionKey)
      return [key, beginMutation(key)] as const
    }))
    const keys = pending.map((descriptor) => lockMapKey(descriptor.resourceType, descriptor.regionKey))
    const scopeVersion = scopeVersionRef.current
    return enqueueEditorLockBatchMutation(mutationQueueRef.current, keys, async () => {
      const eligible = pending.filter((descriptor) => {
        const key = lockMapKey(descriptor.resourceType, descriptor.regionKey)
        return isCurrentOperation(key, versions.get(key) ?? -1)
          && scopeVersion === scopeVersionRef.current
          && scopeKeyRef.current === scopeKey
      })
      if (!eligible.length) return result

      try {
        const { response, payload } = await requestWithDeadline(lockStateEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            data: {
              locale,
              locks: eligible.map((descriptor) => ({
                resourceType: descriptor.resourceType,
                regionKey: descriptor.regionKey,
              })),
            },
          }),
        })
        if (!response.ok) {
          const first = eligible[0]
          if (isEditLockConflict(payload)) {
            onErrorRef.current(errorMessage(
              payload,
              `${first.label} is currently being edited by another user.`,
            ))
            // The polling snapshot may have raced with this acquire. Refresh
            // so the UI can show the authoritative owner and disable the
            // region without turning the expected conflict into an exception.
            void refresh()
            return result
          }
          throw lockError(payload, `Unable to lock ${first.label}.`)
        }
        const nextLocks = ownedLocksFromBatchPayload(payload)
        if (!nextLocks) throw new Error('Unable to acquire the editing locks. The server returned an unsupported response.')
        const serverNow = serverNowFromPayload(payload)
        if (serverNow !== undefined) serverClockOffsetRef.current = serverNow - Date.now()
        const nextByKey = new Map(nextLocks.map((lock) => [lockMapKey(lock.resourceType, lock.regionKey), lock]))
        const missing = eligible.find((descriptor) => {
          const nextLock = nextByKey.get(lockMapKey(descriptor.resourceType, descriptor.regionKey))
          return !nextLock || nextLock.ownerUserId !== currentUserId
        })
        if (missing) {
          await Promise.all(nextLocks
            .filter((lock) => lock.ownerUserId === currentUserId)
            .map((lock) => releaseServerLock(
              endpoints(lock.resourceType),
              lock,
              `Unable to release ${lock.regionKey}.`,
            ).catch(() => undefined)))
          throw new Error(`Unable to lock ${missing.label}.`)
        }
        const accepted: DashboardEditLock[] = []
        for (const descriptor of eligible) {
          const key = lockMapKey(descriptor.resourceType, descriptor.regionKey)
          const nextLock = nextByKey.get(key)
          if (!nextLock) continue
          const shouldRelease = releaseRequestedRef.current.has(key)
          const stale = !isCurrentOperation(key, versions.get(key) ?? -1)
            || scopeVersion !== scopeVersionRef.current
            || scopeKeyRef.current !== scopeKey
            || shouldRelease
          if (stale) {
            if (shouldRelease) releaseRequestedRef.current.delete(key)
            await releaseServerLock(
              endpoints(descriptor.resourceType),
              nextLock,
              `Unable to release ${descriptor.label}.`,
            ).catch(() => undefined)
            continue
          }
          const ownedLock = { ...nextLock, owned: true }
          ownedRef.current.set(key, ownedLock)
          result.set(key, ownedLock)
          accepted.push(ownedLock)
        }
        if (accepted.length) {
          setLocks((currentLocks) => [
            ...currentLocks.filter((entry) => !accepted.some((lock) => (
              lockMapKey(entry.resourceType, entry.regionKey) === lockMapKey(lock.resourceType, lock.regionKey)
            ))),
            ...accepted,
          ])
          void refresh()
        }
        return result
      } catch (cause) {
        const error = cause as Error
        for (const descriptor of eligible) {
          const key = lockMapKey(descriptor.resourceType, descriptor.regionKey)
          if (isCurrentOperation(key, versions.get(key) ?? -1)) {
            onErrorRef.current(error.message || `Unable to lock ${descriptor.label}.`)
          }
        }
        // Acquisition failures are an expected outcome of this hook. Callers
        // use an empty result to keep the region read-only, while the status
        // callback communicates the reason to the user.
        return result
      }
    })
  }, [beginMutation, currentUserId, endpoints, isClientLockActive, isCurrentOperation, locale, lockStateEndpoint, locks, refresh, scopeKey])

  const ensureLock = useCallback(async (descriptor: EditorLockDescriptor): Promise<DashboardEditLock | null> => {
    const key = lockMapKey(descriptor.resourceType, descriptor.regionKey)
    const result = await ensureLocks([descriptor])
    return result.get(key) ?? null
  }, [ensureLocks])

  const release = useCallback(async (descriptor: EditorLockDescriptor) => {
    if (scopeKeyRef.current !== scopeKey) return
    const key = lockMapKey(descriptor.resourceType, descriptor.regionKey)
    const lock = ownedRef.current.get(key) ?? locks.find((entry) => lockMapKey(entry.resourceType, entry.regionKey) === key)
    const hasPendingMutation = mutationQueueRef.current.has(key)
    if (!lock || lock.ownerUserId !== currentUserId) {
      if (hasPendingMutation) {
        // An acquire may still be in flight and has not populated ownedRef yet.
        // Let that queued acquire clean up its exact token when it completes.
        releaseRequestedRef.current.add(key)
        beginMutation(key)
      }
      return
    }
    if (!isValidEditorLockRegion(lock.resourceType, lock.regionKey)) {
      ownedRef.current.delete(key)
      setLocks((current) => current.filter((entry) => lockMapKey(entry.resourceType, entry.regionKey) !== key))
      return
    }
    const lease = hasLeaseToken(lock) ? lock : null
    const version = beginMutation(key)
    releaseRequestedRef.current.add(key)
    ownedRef.current.delete(key)
    setLocks((current) => current.filter((entry) => lockMapKey(entry.resourceType, entry.regionKey) !== key))
    return enqueueEditorLockMutation(mutationQueueRef.current, key, async () => {
      releaseRequestedRef.current.delete(key)
      if (!lease) return
      try {
        await releaseServerLock(
          endpoints(descriptor.resourceType),
          lease,
          `Unable to release ${descriptor.label}.`,
        )
        void refresh()
      } catch (cause) {
        if (isCurrentOperation(key, version)) {
          const error = cause as Error
          onErrorRef.current(error.message || `Unable to release ${descriptor.label}.`)
          await refresh()
        }
      }
    })
  }, [beginMutation, currentUserId, endpoints, isCurrentOperation, locks, refresh, scopeKey])

  const releaseAll = useCallback(async () => {
    // Mark every queued operation before taking the snapshot. An acquire can
    // have a queue entry while its response is still in flight, but no owned
    // row yet; its own callback will then release the exact token it receives.
    const pendingKeys = [...mutationQueueRef.current.keys()]
    const pendingOperations = [...mutationQueueRef.current.values()]
    for (const key of pendingKeys) {
      releaseRequestedRef.current.add(key)
      beginMutation(key)
    }

    const entries = [...ownedRef.current.entries()]
      .filter(([key, lock]) => {
        if (isValidEditorLockRegion(lock.resourceType, lock.regionKey)) return true
        ownedRef.current.delete(key)
        return false
      })
      .map(([, lock]) => lock)
    const versions = new Map(entries.map((lock) => [
      lockMapKey(lock.resourceType, lock.regionKey),
      beginMutation(lockMapKey(lock.resourceType, lock.regionKey)),
    ]))
    for (const lock of entries) {
      releaseRequestedRef.current.add(lockMapKey(lock.resourceType, lock.regionKey))
    }
    ownedRef.current.clear()
    setLocks((current) => current.filter((entry) => (
      entry.ownerUserId !== currentUserId
      && isValidEditorLockRegion(entry.resourceType, entry.regionKey)
    )))
    let failed = false
    const releaseOperations = entries.map(async (lock) => {
      const key = lockMapKey(lock.resourceType, lock.regionKey)
      return enqueueEditorLockMutation(mutationQueueRef.current, key, async () => {
        releaseRequestedRef.current.delete(key)
        if (!hasLeaseToken(lock)) return
        try {
          await releaseServerLock(
            endpoints(lock.resourceType),
            lock,
            'Unable to release all editing locks.',
          )
        } catch (cause) {
          if (isCurrentOperation(key, versions.get(key) ?? -1)) {
            failed = true
            const error = cause as Error
            onErrorRef.current(error.message || 'Unable to release all editing locks.')
          }
        }
      })
    })
    await Promise.all([...pendingOperations, ...releaseOperations])
    if (failed) await refresh()
  }, [beginMutation, currentUserId, endpoints, isCurrentOperation, refresh])

  useEffect(() => {
    if (scopeKeyRef.current !== scopeKey) {
      scopeKeyRef.current = scopeKey
      scopeVersionRef.current += 1
      mutationVersionRef.current += 1
      operationVersionRef.current.clear()
      refreshRequestRef.current += 1
      refreshControllerRef.current?.abort()
      heartbeatControllerRef.current?.abort()
      refreshFollowUpRef.current = false
      serverClockOffsetRef.current = 0
      ownedRef.current.clear()
      setLocks([])
    }

    // The cleanup runs with the previous scope's endpoint and locale, so a
    // page/locale transition releases old leases instead of retaining them
    // until TTL expiry.
    return () => {
      void releaseAll()
    }
  }, [releaseAll, scopeKey])

  const getLock = useCallback((resourceType: EditorLockResource, regionKey: string) => {
    const key = lockMapKey(resourceType, regionKey)
    const owned = ownedRef.current.get(key)
    if (owned && isClientLockActive(owned)) return owned

    const activeByKey = new Map<string, DashboardEditLock>()
    for (const lock of locks) {
      if (isClientLockActive(lock)) {
        activeByKey.set(lockMapKey(lock.resourceType, lock.regionKey), lock)
      }
    }
    for (const lock of ownedRef.current.values()) {
      if (isClientLockActive(lock)) {
        activeByKey.set(lockMapKey(lock.resourceType, lock.regionKey), lock)
      }
    }
    return findConflictingEditorLock(
      { resourceType, regionKey },
      [...activeByKey.values()],
    )
  }, [isClientLockActive, locks])

  const isLockedByOther = useCallback((descriptor: EditorLockDescriptor) => {
    const lock = getLock(descriptor.resourceType, descriptor.regionKey)
    return Boolean(lock && lock.ownerUserId !== currentUserId && isClientLockActive(lock))
  }, [currentUserId, getLock, isClientLockActive])

  return {
    locks,
    currentUserId,
    ensureLock,
    ensureLocks,
    release,
    releaseAll,
    getLock,
    isLockedByOther,
    isLockActive: isClientLockActive,
  }
}
