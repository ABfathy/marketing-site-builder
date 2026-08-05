import type { DashboardThemeMode } from "@/lib/dashboard/types";

const AVATAR_COLORS = {
  dark: ["#f0e8da", "#c39a7d", "#92aa9b", "#88a1ad", "#304348"],
  light: ["#e5d8c6", "#a96f56", "#607f71", "#586f79", "#26383c"],
} satisfies Record<DashboardThemeMode, readonly [string, string, string, string, string]>;

function identityHash(identity: string) {
  let hash = 2166136261;
  const normalizedIdentity = identity.trim().toLowerCase();

  for (let index = 0; index < normalizedIdentity.length; index += 1) {
    hash ^= normalizedIdentity.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

export function avatarPaletteFor(identity: string, theme: DashboardThemeMode): string[] {
  const palette = AVATAR_COLORS[theme];
  const offset = identityHash(identity) % palette.length;

  return [...palette.slice(offset), ...palette.slice(0, offset)];
}
