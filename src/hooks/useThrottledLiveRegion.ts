import { useEffect, useRef, useState } from 'react';

/**
 * Throttles screen-reader aria-live announcements (default 1500 ms) and
 * strictly suppresses text when spoiler-lock is active.
 */
export function useThrottledLiveRegion(
  rawMessage: string,
  suppress: boolean,
  intervalMs = 1500
): string {
  const [announced, setAnnounced] = useState('');
  const lastAtRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (suppress || !rawMessage.trim()) {
      setAnnounced('');
      return;
    }

    const now = Date.now();
    const elapsed = now - lastAtRef.current;
    if (elapsed >= intervalMs) {
      lastAtRef.current = now;
      setAnnounced(rawMessage);
    } else {
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        lastAtRef.current = Date.now();
        setAnnounced(rawMessage);
      }, intervalMs - elapsed);
    }

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [rawMessage, suppress, intervalMs]);

  return suppress ? '' : announced;
}
