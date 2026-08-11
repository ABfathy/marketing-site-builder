import type { DashboardAiPageSnapshot } from "@/lib/dashboard/ai/types";

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, entry]) => entry !== undefined)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, entry]) => [key, canonicalize(entry)]),
    );
  }
  return value;
}

export function dashboardAiSnapshotContent(snapshot: DashboardAiPageSnapshot) {
  return {
    title: snapshot.title,
    path: snapshot.path,
    pageType: snapshot.pageType,
    seo: snapshot.seo,
    sections: snapshot.sections,
  };
}

export function stableDashboardAiJson(value: unknown): string {
  return JSON.stringify(canonicalize(value));
}

export function dashboardAiSnapshotFingerprint(snapshot: DashboardAiPageSnapshot): string {
  const input = stableDashboardAiJson(dashboardAiSnapshotContent(snapshot));
  let high = 0x811c9dc5;
  let low = 0x01000193;
  for (let index = 0; index < input.length; index += 1) {
    high ^= input.charCodeAt(index);
    high = Math.imul(high, 0x01000193);
    low ^= input.charCodeAt(index) + index;
    low = Math.imul(low, 0x27d4eb2d);
  }
  return `${(high >>> 0).toString(16).padStart(8, "0")}${(low >>> 0).toString(16).padStart(8, "0")}`;
}

