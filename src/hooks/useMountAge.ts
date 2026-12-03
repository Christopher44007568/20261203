import { useEffect, useState } from 'react';

/**
 * Seconds since the current module instance mounted. Because ModuleHost keys
 * the subtree by config-section revision, this resets exactly when that
 * module is reloaded — a visible proof of targeted remounting.
 */
export function useMountAge(intervalMs = 1000): number {
  const [mountedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return Math.max(0, Math.floor((now - mountedAt) / 1000));
}

export function formatAge(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ${seconds % 60}s`;
}
