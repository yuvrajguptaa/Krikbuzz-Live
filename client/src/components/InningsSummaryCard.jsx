import React from 'react';
import { Sparkles } from 'lucide-react';

export function InningsSummaryCard({ summaries = [] }) {
  if (!summaries || summaries.length === 0) return null;
  const latest = summaries[summaries.length - 1];

  return (
    <section
      aria-label="Innings Summary"
      className="rounded-2xl border border-emerald-500/30 bg-gradient-to-r from-emerald-500/[0.09] via-navy-900/60 to-transparent p-4 sm:p-5 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5" />
          Innings {latest.innings} Recap · {latest.battingTeam}
        </h3>
        <span className="font-mono text-[10px] font-medium text-slate-500 dark:text-slate-400">
          {latest.source === 'ai' ? 'AI Generated' : 'Verified Stats'} · SEQ #{latest.dataSeq}
        </span>
      </div>

      <p className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
        {latest.scoreSummary}
      </p>

      <ul className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-1">
        {(latest.highlights || []).map((h, i) => (
          <li
            key={i}
            className="rounded-xl border border-slate-200/70 dark:border-white/[0.06] bg-white/70 dark:bg-navy-950/50 px-3 py-2 text-xs text-slate-700 dark:text-slate-300 leading-snug"
          >
            {h}
          </li>
        ))}
      </ul>
    </section>
  );
}
