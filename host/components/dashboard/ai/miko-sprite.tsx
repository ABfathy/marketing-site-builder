import styles from "@/components/dashboard/ai/dashboard-ai-pet.module.css";

export type MikoSpriteState =
  | "idle"
  | "thinking"
  | "proposal_ready"
  | "applying"
  | "saved"
  | "lock_conflict"
  | "error"
  | "session_expiry";

export function MikoSprite({
  state,
  dragging = false,
  className,
}: {
  state: MikoSpriteState;
  dragging?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`${styles.mikoSprite}${className ? ` ${className}` : ""}`}
      data-state={state}
      data-dragging={dragging ? "true" : "false"}
    />
  );
}
