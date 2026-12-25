import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Trophy, Lock, CheckCircle2, Sparkles, Clock } from 'lucide-react';
import { matchApi } from '../services/api';
import { addMyPrediction } from '../redux/matchSlice';
import { addToast } from '../redux/uiSlice';

const BUCKETS = [
  { id: '0-5', label: '0–5', desc: 'Quiet over', accent: 'from-sky-500/20 to-sky-500/5 border-sky-500/40' },
  { id: '6-10', label: '6–10', desc: 'Steady over', accent: 'from-emerald-500/20 to-emerald-500/5 border-emerald-500/50' },
  { id: '11+', label: '11+', desc: 'Big over', accent: 'from-lime-500/25 to-lime-500/5 border-lime-400/50' },
];

export function PredictionsPanel({ matchId, match, myPredictions = [] }) {
  const dispatch = useDispatch();
  const { user } = useSelector((s) => s.auth);
  const [selectedBucket, setSelectedBucket] = useState('6-10');
  const [submitting, setSubmitting] = useState(false);

  const windowInfo = match?.predictionWindow || { innings: 1, over: 1, isOpen: false };
  const targetInnings = windowInfo.innings;
  const targetOver = windowInfo.over;

  const alreadyPredicted = myPredictions.find(
    (p) =>
      p.cycle === match?.cycle &&
      p.innings === targetInnings &&
      p.over === targetOver
  );

  const isLocked = !windowInfo.isOpen || match?.status === 'completed';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user || submitting || isLocked || alreadyPredicted) return;

    setSubmitting(true);
    try {
      const res = await matchApi.submitPrediction(matchId, {
        innings: targetInnings,
        over: targetOver,
        bucket: selectedBucket,
      });
      dispatch(addMyPrediction(res.prediction));
      dispatch(
        addToast({
          type: 'success',
          message: `Locked in ${selectedBucket} runs for Over ${targetOver}!`,
        })
      );
    } catch (err) {
      dispatch(addToast({ type: 'error', message: err.message }));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="broadcast-card overflow-hidden">
      <div className="broadcast-card-header">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Over Predictor
          </h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
          <Clock className="h-2.5 w-2.5" />
          Inn {targetInnings} · Ov {targetOver}
        </span>
      </div>

      <div className="p-4 space-y-4">
        <div className="flex items-center justify-between rounded-xl bg-slate-100/70 dark:bg-white/[0.03] px-3 py-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
          <span>Exact <strong className="text-emerald-500 font-mono">+10</strong></span>
          <span>Adjacent <strong className="text-sky-400 font-mono">+3</strong></span>
          <span>Miss <strong className="font-mono">0</strong></span>
        </div>

        {!user ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/15 bg-slate-50/50 dark:bg-white/[0.02] p-4 text-center space-y-3">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Predict runs in Over {targetOver} before its first ball is bowled and climb the live leaderboard.
            </p>
            <Link
              to="/login"
              className="inline-flex items-center rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-navy-950 hover:bg-emerald-400 transition-colors"
            >
              Sign in to Predict
            </Link>
          </div>
        ) : alreadyPredicted ? (
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
            <div className="text-xs min-w-0">
              <p className="font-bold text-emerald-700 dark:text-emerald-300">
                Locked: {alreadyPredicted.bucket} runs
              </p>
              <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                Auto-settles at end of Over {targetOver}.
              </p>
            </div>
          </div>
        ) : isLocked ? (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 flex items-center gap-3">
            <Lock className="h-5 w-5 text-amber-400 shrink-0" />
            <p className="text-xs text-amber-800 dark:text-amber-200">
              Window closed for now. Next over opens automatically.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {BUCKETS.map((b) => {
                const active = selectedBucket === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedBucket(b.id)}
                    className={`rounded-xl border p-3 text-center transition-all ${
                      active
                        ? `bg-gradient-to-b ${b.accent} ring-1 ring-emerald-500/60 scale-[1.02]`
                        : 'border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.02] hover:border-emerald-500/40'
                    }`}
                  >
                    <div className="font-mono text-sm font-extrabold text-slate-900 dark:text-white">
                      {b.label}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {b.desc}
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold text-navy-950 hover:bg-emerald-400 disabled:opacity-60 transition-all shadow-sm"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {submitting ? 'Locking pick...' : `Lock ${selectedBucket} runs · Over ${targetOver}`}
            </button>
          </form>
        )}

        {user && myPredictions.length > 0 && (
          <div className="pt-3 border-t border-slate-100 dark:border-white/[0.06] space-y-2">
            <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Your Recent Picks
            </h3>
            <div className="max-h-40 overflow-y-auto space-y-1.5">
              {myPredictions.slice(0, 8).map((p) => (
                <div
                  key={p._id || `${p.cycle}-${p.innings}-${p.over}`}
                  className="flex items-center justify-between rounded-lg bg-slate-50 dark:bg-white/[0.03] px-2.5 py-1.5 text-[11px]"
                >
                  <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                    C{p.cycle} I{p.innings} O{p.over} · <strong className="text-slate-900 dark:text-white">{p.bucket}</strong>
                  </span>
                  {p.status === 'settled' ? (
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        p.points === 10
                          ? 'text-emerald-400'
                          : p.points === 3
                            ? 'text-sky-400'
                            : 'text-slate-400'
                      }`}
                    >
                      +{p.points} ({p.actualRuns})
                    </span>
                  ) : (
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-400">
                      Pending
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
