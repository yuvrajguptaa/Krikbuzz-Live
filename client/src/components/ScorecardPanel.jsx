import React, { useState, useEffect } from 'react';
import { ClipboardList } from 'lucide-react';
import { TeamCrest } from './TeamCrest';

export function ScorecardPanel({ match }) {
  const scorecards = match?.inningsScorecards || [];
  const [selectedInnings, setSelectedInnings] = useState(match?.currentInnings || 1);

  useEffect(() => {
    if (match?.currentInnings && scorecards.length === 1) {
      setSelectedInnings(match.currentInnings);
    }
  }, [match?.currentInnings, scorecards.length]);

  if (scorecards.length === 0) {
    return (
      <div className="broadcast-card p-8 text-center text-sm text-slate-500">
        Scorecard will appear once the match starts.
      </div>
    );
  }

  const active =
    scorecards.find((s) => s.innings === selectedInnings) ||
    scorecards[scorecards.length - 1];

  const batters = (active.batters || []).filter(
    (b) => b.balls > 0 || b.runs > 0 || b.isOut || b.isAtCrease
  );
  const bowlers = (active.bowlers || []).filter(
    (b) => b.legalBalls > 0 || b.runs > 0 || b.wides > 0 || b.noBalls > 0
  );
  const totalRunsDenom = Math.max(1, active.runs || 1);

  return (
    <div className="broadcast-card overflow-hidden">
      <div className="broadcast-card-header flex-wrap">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-emerald-500" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Full Scorecard
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-white/[0.05] p-0.5 border border-slate-200/70 dark:border-white/[0.06]">
          {scorecards.map((sc) => (
            <button
              key={sc.innings}
              type="button"
              aria-pressed={active.innings === sc.innings}
              onClick={() => setSelectedInnings(sc.innings)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-bold transition-all ${
                active.innings === sc.innings
                  ? 'bg-emerald-500 text-navy-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <TeamCrest teamName={sc.battingTeam} size="sm" />
              <span className="font-mono tabular-nums">
                {sc.runs}/{sc.wickets}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 space-y-6">
        {/* Batting Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] text-left text-xs sm:text-[13px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/[0.07] text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3 font-bold">Batter</th>
                <th className="py-2 px-2 text-right font-bold">R</th>
                <th className="py-2 px-2 text-right font-bold">B</th>
                <th className="py-2 px-2 text-right font-bold">4s</th>
                <th className="py-2 px-2 text-right font-bold">6s</th>
                <th className="py-2 pl-2 text-right font-bold">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.04]">
              {batters.map((b) => {
                const share = Math.min(100, Math.round((b.runs / totalRunsDenom) * 100));
                return (
                  <tr
                    key={b.name}
                    className={`transition-colors ${
                      b.isOnStrike && !b.isOut
                        ? 'bg-emerald-500/[0.07]'
                        : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.02]'
                    }`}
                  >
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {b.name}
                        </span>
                        {b.isOnStrike && !b.isOut && (
                          <span className="rounded bg-lime-400/20 px-1 text-[9px] font-extrabold text-lime-700 dark:text-lime-300">
                            *
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {b.isOut ? b.dismissal : b.isAtCrease ? 'not out' : 'yet to bat'}
                      </div>
                      {b.runs > 0 && (
                        <div className="mt-1 h-1 w-24 rounded-full bg-slate-200 dark:bg-white/[0.06] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500/80"
                            style={{ width: `${share}%` }}
                          />
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                      {b.runs}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {b.balls}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {b.fours}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {b.sixes}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {Number(b.strikeRate || 0).toFixed(1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-100/70 dark:bg-white/[0.03] px-3.5 py-2.5 text-xs">
            <span className="text-slate-600 dark:text-slate-400">
              Extras: <strong className="font-mono text-slate-900 dark:text-white">{active.extras?.total ?? 0}</strong>{' '}
              <span className="text-[11px]">(w {active.extras?.wides ?? 0}, nb {active.extras?.noBalls ?? 0})</span>
            </span>
            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
              <strong>{active.runs}/{active.wickets}</strong> ({active.overs} ov · RR {Number(active.runRate || 0).toFixed(2)})
            </span>
          </div>
        </div>

        {/* Bowling Table */}
        {bowlers.length > 0 && (
          <div className="overflow-x-auto">
            <h3 className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Bowling · {active.bowlingTeam}
            </h3>
            <table className="w-full min-w-[380px] text-left text-xs sm:text-[13px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/[0.07] text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-bold">Bowler</th>
                  <th className="py-2 px-2 text-right font-bold">O</th>
                  <th className="py-2 px-2 text-right font-bold">M</th>
                  <th className="py-2 px-2 text-right font-bold">R</th>
                  <th className="py-2 px-2 text-right font-bold">W</th>
                  <th className="py-2 pl-2 text-right font-bold">Econ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.04]">
                {bowlers.map((bw) => (
                  <tr
                    key={bw.name}
                    className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-2 pr-3 font-semibold text-slate-900 dark:text-white">
                      {bw.name}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {bw.overs}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {bw.maidens}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {bw.runs}
                    </td>
                    <td className="py-2 px-2 text-right font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {bw.wickets}
                    </td>
                    <td className="py-2 pl-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {Number(bw.economy || 0).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Fall of Wickets */}
        {active.fallOfWickets?.length > 0 && (
          <div>
            <h3 className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Fall of Wickets
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {active.fallOfWickets.map((f) => (
                <span
                  key={f.wicket}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-500/20 bg-red-500/[0.06] px-2 py-1 text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-200"
                >
                  <strong className="text-red-500">{f.runs}/{f.wicket}</strong>
                  <span className="text-slate-500 dark:text-slate-400 font-sans">
                    {f.batter.split(' ').pop()} ({f.overs})
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
