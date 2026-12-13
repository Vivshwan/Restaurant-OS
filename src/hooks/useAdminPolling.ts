"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const adminPollIntervalMs = 5000;

export function useAdminPolling<T>(
  path: string, initialData: T, { onUpdate, immediate = false }: { onUpdate?: (data: T) => void; immediate?: boolean } = {},
) {
  const [data, setData] = useState(initialData);
  const [failed, setFailed] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const pending = useRef<AbortController | null>(null);

  const refresh = useCallback(() => {
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    const timeout = window.setTimeout(() => {
      if (!request.signal.aborted) {
        request.abort();
        setFailed(true);
      }
    }, 10000);

    async function poll() {
      try {
        const response = await fetch(path, { cache: "no-store", signal: request.signal });
        if (!response.ok) throw new Error("Could not refresh admin data.");
        const result = await response.json() as { success: true; data: T } | { success: false };
        if (!result.success) throw new Error("Could not refresh admin data.");
        if (request.signal.aborted) return;
        setData(result.data);
        setFailed(false);
        setLastSyncedAt(Date.now());
        onUpdate?.(result.data);
      } catch {
        if (!request.signal.aborted) setFailed(true);
      } finally {
        window.clearTimeout(timeout);
        if (pending.current === request) pending.current = null;
      }
    }
    void poll();
  }, [path, onUpdate]);

  useEffect(() => {
    const firstPoll = immediate ? window.setTimeout(refresh, 0) : undefined;
    const timer = window.setInterval(() => { if (!pending.current) refresh(); }, adminPollIntervalMs);
    return () => {
      window.clearTimeout(firstPoll);
      window.clearInterval(timer);
      pending.current?.abort();
      pending.current = null;
    };
  }, [refresh, immediate]);

  return { data, failed, refresh, lastSyncedAt };
}
