import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, CheckCircle2, Clock, Radio } from 'lucide-react';
import { BallBadge } from './BallBadge';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'boundaries', label: '4s & 6s' },
  { id: 'wickets', label: 'Wickets' },
];

export function CommentaryFeed({ balls = [] }) {
  const [filter, setFilter] = useState('all');

  const ordered = [...balls]
    .sort((a, b) => b.seq - a.seq)
    .filter((ball) => {
      if (filter === 'boundaries') return ball.isBoundary || ball.batterRuns === 4 || ball.batterRuns === 6;
      if (filter === 'wickets') return ball.isWicket;
      return true;
    });

  return (
    <div className="broadcast-card overflow-hidden">
      <div className="broadcast-card-header flex-wrap">
        <div className="flex items-center gap-2">
          <Radio className="h-4 w-4 text-emerald-500" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Ball-by-Ball Commentary
          </h2>
          <span className="rounded-md bg-slate-100 dark:bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
            {ordered.length}
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-white/[0.05] p-0.5 border border-slate-200/70 dark:border-white/[0.06]">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all ${
                filter === f.id
                  ? 'bg-emerald-500 text-navy-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="max-h-[520px] overflow-y-auto divide-y divide-slate-100 dark:divide-white/[0.05]">
        {ordered.length === 0 ? (
          <div className="p-10 text-center space-y-1.5">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {filter === 'all' ? 'Waiting for live deliveries' : `No ${filter} yet`}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {filter === 'all'
                ? 'Incoming balls will stream here automatically every few seconds.'
                : 'Switch back to All to inspect every delivery.'}
            </p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {ordered.map((ball) => {
              const overStr = `${Math.max(0, (ball.over || 1) - 1)}.${ball.ball ?? 0}`;
              const isAI = ball.commentaryStatus === 'ai';
              const isPending =
                !ball.commentary ||
                ball.commentaryStatus === 'pending' ||
                ball.commentaryStatus === 'processing';

              const highlightBorder = ball.isWicket
                ? 'border-l-2 border-l-red-500 bg-red-500/[0.05]'
                : ball.batterRuns === 6
                  ? 'border-l-2 border-l-emerald-400 bg-emerald-500/[0.05]'
                  : ball.batterRuns === 4
                    ? 'border-l-2 border-l-sky-400 bg-sky-500/[0.04]'
                    : 'border-l-2 border-l-transparent';

              return (
                <React.Fragment key={ball.seq}>
                  {ball.overCompleted && filter === 'all' && (
                    <div className="flex items-center justify-between bg-slate-100/90 dark:bg-navy-950/75 px-4 py-1.5 text-[11px] font-semibold">
                      <span className="font-display uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        End of Over {ball.over}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {ball.score?.battingTeam} {ball.score?.runs}/{ball.score?.wickets}
                      </span>
                    </div>
                  )}

                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className={`flex items-start gap-3 px-4 py-3 hover:bg-slate-50/80 dark:hover:bg-white/[0.025] transition-colors ${highlightBorder}`}
                  >
                    <div className="flex flex-col items-center gap-1 pt-0.5 min-w-[42px] shrink-0">
                      <span className="font-mono text-[11px] font-bold tabular-nums text-slate-500 dark:text-slate-400">
                        {overStr}
                      </span>
                      <BallBadge label={ball.label} size="sm" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                          {ball.bowler} <span className="text-slate-400 font-normal">to</span> {ball.batter}
                        </p>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isPending ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                              <Clock className="h-2.5 w-2.5" />
                              Sync
                            </span>
                          ) : isAI ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 border border-emerald-500/25 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                              <Sparkles className="h-2.5 w-2.5" />
                              AI
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/10 border border-sky-500/20 px-1.5 py-0.5 text-[10px] font-medium text-sky-700 dark:text-sky-300">
                              <CheckCircle2 className="h-2.5 w-2.5" />
                              Verified
                            </span>
                          )}
                          <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                            #{ball.seq}
                          </span>
                        </div>
                      </div>

                      <p className="mt-1 text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed">
                        {ball.commentary ||
                          `${ball.batter} vs ${ball.bowler}: ${ball.isWicket ? 'WICKET!' : `${ball.totalRuns} run${ball.totalRuns === 1 ? '' : 's'}`}`}
                      </p>
                    </div>
                  </motion.div>
                </React.Fragment>
              );
            })}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
