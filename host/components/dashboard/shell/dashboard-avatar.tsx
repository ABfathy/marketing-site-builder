"use client";

import BoringAvatar from "boring-avatars";
import { useDashboardTheme } from "@/components/dashboard/shell/dashboard-theme";
import { avatarPaletteFor } from "@/lib/dashboard/avatar";
import { cn } from "@/lib/utils";

type DashboardAvatarProps = {
  identity: string;
  size: number;
  className?: string;
};

export function DashboardAvatar({ identity, size, className }: DashboardAvatarProps) {
  const theme = useDashboardTheme();
  const normalizedIdentity = identity.trim().toLowerCase();

  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden bg-[var(--dashboard-surface-soft)] outline outline-1 -outline-offset-1 outline-[var(--dashboard-avatar-outline)]",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <BoringAvatar
        name={normalizedIdentity}
        variant="beam"
        size={size}
        aria-hidden="true"
        colors={avatarPaletteFor(normalizedIdentity, theme)}
      />
    </span>
  );
}
