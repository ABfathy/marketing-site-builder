export type RegionVersions = Record<string, string>;

export function regionVersionsFromPayload(value: unknown, fallback: RegionVersions): RegionVersions {
  if (!value || typeof value !== "object" || Array.isArray(value)) return fallback;
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
  );
}

/** Adopts new versions only for the regions this client just wrote. */
export function mergeSavedRegionVersions(
  current: RegionVersions,
  payload: unknown,
  savedRegionKeys: string[],
): RegionVersions {
  const received = regionVersionsFromPayload(payload, {});
  const next = { ...current };
  for (const regionKey of savedRegionKeys) {
    if (received[regionKey]) next[regionKey] = received[regionKey];
  }
  return next;
}

/**
 * Reconciles the local Page versions with a successful draft save.
 *
 * `contentRevision` is the last server revision at which every region of the
 * local draft was known to be current. The CMS adds exactly one revision per
 * save, so landing on the next revision proves nobody else wrote in between
 * and every returned version describes content this client already holds. That
 * includes `page-layout`, which changes with any section, and removed sections.
 *
 * Otherwise another editor's regions are missing locally. Their versions and
 * the content revision stay behind, so later structural saves and AI requests
 * conflict instead of overwriting or ignoring that newer work.
 */
export function reconcileSavedPageVersions({
  contentRevision,
  regionVersions,
  savedRegionKeys,
  nextRevision,
  nextRegionVersions,
}: {
  contentRevision: number;
  regionVersions: RegionVersions;
  savedRegionKeys: string[];
  nextRevision: number;
  nextRegionVersions: unknown;
}): { contentRevision: number; regionVersions: RegionVersions } {
  const received = regionVersionsFromPayload(nextRegionVersions, {});
  if (nextRevision === contentRevision + 1 && Object.keys(received).length) {
    return { contentRevision: nextRevision, regionVersions: received };
  }
  return {
    contentRevision,
    regionVersions: mergeSavedRegionVersions(regionVersions, received, savedRegionKeys),
  };
}
