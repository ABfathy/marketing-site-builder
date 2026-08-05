export type EditorFieldUpdate<T> = T | ((current: T) => T)

export function applyEditorFieldUpdate<T>(
  current: T,
  update: EditorFieldUpdate<T>,
): T {
  return typeof update === 'function'
    ? (update as (current: T) => T)(current)
    : update
}

export function areEditorRevisionsCurrent(
  currentPageRevision: number,
  savedPageRevision: number,
  currentSiteRevision: number,
  savedSiteRevision: number,
): boolean {
  return (
    currentPageRevision === savedPageRevision &&
    currentSiteRevision === savedSiteRevision
  )
}
