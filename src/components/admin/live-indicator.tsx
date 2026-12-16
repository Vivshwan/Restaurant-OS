"use client";

import { CircleDot, CloudOff, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export function LiveIndicator({ lastSyncedAt, failed, compact = false }: {
  lastSyncedAt: number | null; failed: boolean; compact?: boolean;
}) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const Icon = failed ? CloudOff : lastSyncedAt === null ? RefreshCw : CircleDot;
  const age = lastSyncedAt === null ? 0 : Math.max(0, Math.floor(((now ?? lastSyncedAt) - lastSyncedAt) / 1000));
  const ageLabel = age >= 3600 ? `${Math.floor(age / 3600)}h` : age >= 60 ? `${Math.floor(age / 60)}m` : `${age}s`;
  return (
    <span className={cn("inline-flex min-h-7 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2 text-xs font-medium tabular-nums sm:w-40",
      compact ? "w-20" : "w-27",
      failed ? "bg-danger-subtle text-destructive" : lastSyncedAt === null ? "bg-muted text-muted-foreground" : "bg-success-subtle text-success")}>
      <Icon aria-hidden="true" className={cn("size-3.5 shrink-0", !failed && lastSyncedAt !== null && "admin-live-pulse")} />
      <span>{failed && compact ? <><span className="sr-only sm:not-sr-only">Sync </span>paused</>
        : failed ? "Sync paused" : lastSyncedAt === null ? "Syncing" : "Live"}</span>
      {lastSyncedAt !== null && <>
        <span className="hidden sm:inline">· {ageLabel} ago</span>
        {!failed && !compact && <span className="sm:hidden"><span className="sr-only">synced </span>· {ageLabel}<span className="sr-only"> ago</span></span>}
      </>}
    </span>
  );
}
