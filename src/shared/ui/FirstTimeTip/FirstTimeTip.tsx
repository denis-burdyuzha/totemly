import { useEffect, useSyncExternalStore } from "react";

import styles from "./FirstTimeTip.module.scss";
import { activeTip, markTipSeen, requestTip, subscribeTips } from "./tipStore";

interface FirstTimeTipProps {
  tipKey: string;
  text: string;
  /** false → not requested (e.g. an old user, or the moment hasn't come) */
  enabled?: boolean;
  className?: string;
}

/** A one-time hint bubble in the flow of the page; «Понятно» closes it for good */
export function FirstTimeTip({ tipKey, text, enabled = true, className }: FirstTimeTipProps) {
  useEffect(() => (enabled ? requestTip(tipKey) : undefined), [enabled, tipKey]);
  const active = useSyncExternalStore(subscribeTips, activeTip, () => null);
  if (!enabled || active !== tipKey) return null;
  return (
    <div
      className={className ? `${styles.tip} ${className}` : styles.tip}
      role="note"
      data-testid={`tip-${tipKey}`}
    >
      <span className={styles.icon} aria-hidden="true">
        ✦
      </span>
      <p className={styles.text}>{text}</p>
      <button type="button" className={styles.close} onClick={() => markTipSeen(tipKey)}>
        Понятно
      </button>
    </div>
  );
}
