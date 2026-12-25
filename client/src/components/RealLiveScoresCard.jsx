import React, { useEffect, useState } from 'react';
import { RefreshCw, Radio, AlertTriangle, Clock, ShieldCheck } from 'lucide-react';
import { API_URL } from '../services/api';

export function RealLiveScoresCard() {
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [streamConnected, setStreamConnected] = useState(false);

  useEffect(() => {
    let active = true;
    let source;

    const fallbackFetch = async () => {
      try {
        const res = await fetch(`${API_URL}/api/live-scores`);
        if (!res.ok) return;
        const data = await res.json();
        if (active) {
          setPayload(data);
          setLoading(false);
        }
      } catch {
        if (active) setLoading(false);
      }
    };

    try {
      source = new EventSource(`${API_URL}/api/live-scores/stream`);
      source.onopen = () => {
        if (active) setStreamConnected(true);
      };
      source.addEventListener('scores', (event) => {
        try {
          const data = JSON.parse(event.data);
          if (active) {
            setPayload(data);
            setLoading(false);
            setStreamConnected(true);
          }
        } catch {
          // ignore malformed SSE event
        }
      });
      source.onerror = () => {
        if (active) {
          setStreamConnected(false);
          fallbackFetch();
        }
      };
    } catch {
      fallbackFetch();
    }

    return () => {
      active = false;
      source?.close();
    };
  }, []);

  const handleManualRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const res = await fetch(`${API_URL}/api/live-scores?refresh=true`);
      if (res.ok) {
        const data = await res.json();
        setPayload(data);
      }
    } catch {
      // keep existing cached view
    } finally {
      setRefreshing(false);
    }
  };

  const matches = payload?.matches || [];
  const isStale = Boolean(payload?.stale);
  const isUnconfigured = payload && payload.configured === false;

  return (
    <section aria-label="Real-world Live Cricket Scores" className="broadcast-card overflow-hidden">
      <div className="broadcast-card-header flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <Radio
            className={`h-4 w-4 shrink-0 ${
              streamConnected ? 'text-lime-400 animate-pulse' : 'text-slate-400'
            }`}
            aria-hidden="true"
          />
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
            Live Scores Feed (CricketData.org)
          </h2>
          {payload?.highlightedTeam && (
            <span className="rounded-full bg-sky-500/15 border border-sky-500/30 px-2 py-0.5 text-[10px] font-bold text-sky-600 dark:text-sky-300 shrink-0">
              {payload.highlightedTeam} Focus
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-3 w-3" />
            SSE · 15m Cache
          </span>
          {payload?.cachedAt && (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-500 dark:text-slate-400">
              <Clock className="h-3 w-3" />
              {new Date(payload.cachedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100/70 dark:bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-emerald-500/40 disabled:opacity-50 transition-colors"
            aria-label="Refresh live scores"
          >
            <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {isStale && payload?.error && !isUnconfigured && (
        <div className="flex items-center gap-2 border-b border-amber-500/25 bg-amber-500/10 px-4 py-2 text-[11px] text-amber-700 dark:text-amber-300">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>
            Showing cached data (stale): {payload.error}
          </span>
        </div>
      )}

      {payload?.refreshThrottled && (
        <div className="border-b border-sky-500/20 bg-sky-500/10 px-4 py-1.5 text-[11px] text-sky-700 dark:text-sky-300">
          Manual refresh guarded to protect free API quota. Next refresh allowed in {payload.retryAfterSec}s.
        </div>
      )}

      <div className="p-4">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="skeleton-shimmer h-24 w-full" />
            <div className="skeleton-shimmer h-24 w-full" />
          </div>
        ) : isUnconfigured ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/15 bg-slate-50/60 dark:bg-white/[0.02] p-5 text-center space-y-1">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Live external feed not configured
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Add <code className="font-mono">CRICKET_API_KEY</code> to <code className="font-mono">server/.env</code> to stream real matches from CricketData.org (auto-cached every 15 minutes).
            </p>
          </div>
        ) : matches.length === 0 ? (
          <div className="rounded-xl border border-slate-200/70 dark:border-white/[0.06] bg-slate-50/50 dark:bg-white/[0.02] p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No live matches returned right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {matches.slice(0, 6).map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-slate-200/80 dark:border-white/[0.07] bg-slate-50/70 dark:bg-navy-950/50 p-3.5 space-y-2.5 min-w-0"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-display text-xs font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                    {m.name}
                  </p>
                  {m.teams?.some((t) => t.toLowerCase().includes('india')) && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-600 dark:text-emerald-300 shrink-0">
                      IND
                    </span>
                  )}
                </div>

                {m.score?.length > 0 ? (
                  <div className="space-y-1">
                    {m.score.map((s, idx) => (
                      <div
                        key={`${m.id}-inn-${idx}`}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-slate-600 dark:text-slate-400 truncate">
                          {s.inning}
                        </span>
                        <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
                          {s.r}/{s.w} <span className="font-normal text-slate-500">({s.o})</span>
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500">Scorecard pending</p>
                )}

                <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 truncate">
                  {m.status}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
