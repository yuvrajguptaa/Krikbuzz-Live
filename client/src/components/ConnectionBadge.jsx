import React from 'react';
import { Wifi, WifiOff, RefreshCw, DownloadCloud } from 'lucide-react';
import { formatRelativeTime } from '../utils/formatters';

const STATUS_MAP = {
  connected: {
    label: 'Live Sync',
    dotClass: 'bg-lime-400 shadow-[0_0_8px_#a3e635]',
    pulse: true,
    pillClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    Icon: Wifi,
  },
  connecting: {
    label: 'Connecting',
    dotClass: 'bg-amber-400',
    pulse: true,
    pillClass: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    Icon: RefreshCw,
  },
  reconnecting: {
    label: 'Reconnecting',
    dotClass: 'bg-amber-400',
    pulse: true,
    pillClass: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    Icon: RefreshCw,
  },
  catching_up: {
    label: 'Catching up',
    dotClass: 'bg-sky-400',
    pulse: true,
    pillClass: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    Icon: DownloadCloud,
  },
  offline: {
    label: 'Offline',
    dotClass: 'bg-red-500',
    pulse: false,
    pillClass: 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300',
    Icon: WifiOff,
  },
};

export function ConnectionBadge({ status = 'connecting', lastUpdatedAt, isStaleCache = false }) {
  const cfg = STATUS_MAP[status] || STATUS_MAP.connecting;
  const { Icon } = cfg;

  return (
    <div className="flex flex-wrap items-center gap-2" aria-live="polite">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${cfg.pillClass}`}
      >
        <span className="relative flex h-2 w-2">
          {cfg.pulse && (
            <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${cfg.dotClass}`} />
          )}
          <span className={`relative inline-flex h-2 w-2 rounded-full ${cfg.dotClass}`} />
        </span>
        <Icon className="h-3 w-3 opacity-80" aria-hidden="true" />
        <span>{cfg.label}</span>
      </span>

      {isStaleCache && (
        <span className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
          Cached
        </span>
      )}

      {lastUpdatedAt && (
        <span className="hidden sm:inline text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          {formatRelativeTime(lastUpdatedAt)}
        </span>
      )}
    </div>
  );
}
