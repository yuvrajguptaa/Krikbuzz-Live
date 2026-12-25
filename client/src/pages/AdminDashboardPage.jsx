import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { ShieldCheck, Play, Pause, FastForward, RefreshCw, AlertTriangle } from 'lucide-react';
import { adminApi, matchApi } from '../services/api';
import { addToast } from '../redux/uiSlice';

export function AdminDashboardPage() {
  const dispatch = useDispatch();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadOverview = async () => {
    try {
      const res = await adminApi.getOverview();
      setData(res);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: err.message }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
    const timer = setInterval(loadOverview, 4000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSimulate = async (count = 1) => {
    setBusy(true);
    try {
      await matchApi.simulate('demo', { count });
      dispatch(addToast({ type: 'success', message: `Simulated ${count} ball${count === 1 ? '' : 's'}!` }));
      await loadOverview();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: err.message }));
    } finally {
      setBusy(false);
    }
  };

  const handleControl = async (action) => {
    setBusy(true);
    try {
      await adminApi.controlSimulator({ action });
      dispatch(addToast({ type: 'info', message: `Simulator ${action}d.` }));
      await loadOverview();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: err.message }));
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 space-y-4">
        <div className="skeleton-shimmer h-10 w-64" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton-shimmer h-28" />
          ))}
        </div>
      </div>
    );
  }

  const stats = [
    { label: 'WS Clients', value: data?.websocket?.totalClients ?? 0 },
    { label: 'Latest Seq', value: data?.match?.lastSeq ?? 0 },
    { label: 'Persisted Balls', value: data?.counts?.totalPersistedBalls ?? 0 },
    { label: 'Users', value: data?.counts?.totalUsers ?? 0 },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-7 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-emerald-500" />
            Admin Operations
          </h1>
          <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {data?.simulator?.instanceId} · uptime {data?.uptimeSeconds}s · redis:{' '}
            {data?.redis?.enabled ? 'on' : 'single-node'}
          </p>
        </div>

        <button
          onClick={loadOverview}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/10 px-3 py-2 text-xs font-semibold hover:border-emerald-500/50 transition-colors"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {stats.map((s) => (
          <div key={s.label} className="broadcast-card p-4 sm:p-5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {s.label}
            </p>
            <p className="mt-1 font-mono text-2xl sm:text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {s.value}
            </p>
          </div>
        ))}
      </div>

      <div className="broadcast-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Simulator Controls
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
              {data?.simulator?.paused ? 'PAUSED' : data?.simulator?.running ? 'RUNNING' : 'STOPPED'} · {data?.simulator?.intervalMs}ms · Cycle #{data?.match?.cycle}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              disabled={busy}
              onClick={() => handleControl(data?.simulator?.paused ? 'resume' : 'pause')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/10 px-3.5 py-2 text-xs font-semibold hover:border-emerald-500/50 disabled:opacity-50"
            >
              {data?.simulator?.paused ? (
                <Play className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Pause className="h-3.5 w-3.5 text-amber-500" />
              )}
              {data?.simulator?.paused ? 'Resume' : 'Pause'}
            </button>
            <button
              disabled={busy}
              onClick={() => handleSimulate(1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-navy-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              <FastForward className="h-3.5 w-3.5" />
              +1 Ball
            </button>
            <button
              disabled={busy}
              onClick={() => handleSimulate(6)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-white/[0.06] border border-white/10 px-3.5 py-2 text-xs font-bold text-white hover:border-emerald-500/50 disabled:opacity-50"
            >
              +1 Over (6 Balls)
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="broadcast-card p-5 space-y-2">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            AI Commentary Queue
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            {data?.ai?.provider} ({data?.ai?.mode})
          </p>
          <div className="grid grid-cols-3 gap-2 pt-2 text-center">
            <div className="rounded-xl bg-slate-50 dark:bg-white/[0.03] p-2.5">
              <div className="font-mono font-bold tabular-nums text-amber-400">{data?.commentary?.dbCounts?.pending ?? 0}</div>
              <div className="text-[10px] text-slate-500">Pending</div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-white/[0.03] p-2.5">
              <div className="font-mono font-bold tabular-nums text-emerald-400">{data?.commentary?.dbCounts?.ai ?? 0}</div>
              <div className="text-[10px] text-slate-500">AI</div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-white/[0.03] p-2.5">
              <div className="font-mono font-bold tabular-nums text-sky-400">{data?.commentary?.dbCounts?.fallback ?? 0}</div>
              <div className="text-[10px] text-slate-500">Verified</div>
            </div>
          </div>
        </div>

        <div className="broadcast-card p-5 space-y-2">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Chat Moderation
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Fail-closed safety filter active
          </p>
          <div className="grid grid-cols-3 gap-2 pt-2 text-center">
            <div className="rounded-xl bg-slate-50 dark:bg-white/[0.03] p-2.5">
              <div className="font-mono font-bold tabular-nums text-emerald-400">{data?.moderation?.dbCounts?.approved ?? 0}</div>
              <div className="text-[10px] text-slate-500">Approved</div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-white/[0.03] p-2.5">
              <div className="font-mono font-bold tabular-nums text-red-400">{data?.moderation?.dbCounts?.blocked ?? 0}</div>
              <div className="text-[10px] text-slate-500">Blocked</div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-white/[0.03] p-2.5">
              <div className="font-mono font-bold tabular-nums text-slate-700 dark:text-slate-200">{data?.moderation?.metrics?.unavailable ?? 0}</div>
              <div className="text-[10px] text-slate-500">Unavailable</div>
            </div>
          </div>
        </div>
      </div>

      <div className="broadcast-card p-5 space-y-3">
        <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-400" />
          Recent Application Errors
        </h2>
        {!data?.recentErrors?.length ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">No recent errors recorded.</p>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {data.recentErrors.map((e) => (
              <div key={e.id} className="rounded-lg bg-red-500/5 border border-red-500/20 px-3 py-2 text-xs">
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span className="font-bold text-red-400">{e.scope}</span>
                  <span>{new Date(e.timestamp).toLocaleTimeString()}</span>
                </div>
                <p className="text-slate-800 dark:text-slate-200 mt-0.5">{e.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
