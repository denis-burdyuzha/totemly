/**
 * First-time tips: each is shown until closed (then never again on this device — localStorage
 * `totemly:tip:<key>`), and only one at a time: the first requesting tip in mount order wins, the next one waits.
 */
const PREFIX = "totemly:tip:";
const listeners = new Set<() => void>();
let requests: string[] = [];

const emit = () => {
  for (const l of listeners) l();
};

export function tipSeen(key: string): boolean {
  try {
    return window.localStorage.getItem(PREFIX + key) === "1";
  } catch {
    return false;
  }
}

export function markTipSeen(key: string): void {
  try {
    window.localStorage.setItem(PREFIX + key, "1");
  } catch {
    /* ignore */
  }
  requests = requests.filter((k) => k !== key);
  emit();
}

export function requestTip(key: string): () => void {
  if (!tipSeen(key) && !requests.includes(key)) {
    requests = [...requests, key];
    emit();
  }
  return () => {
    requests = requests.filter((k) => k !== key);
    emit();
  };
}

export const activeTip = (): string | null => requests[0] ?? null;

export function subscribeTips(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** tests only */
export function resetTipsForTest(): void {
  requests = [];
  emit();
}
