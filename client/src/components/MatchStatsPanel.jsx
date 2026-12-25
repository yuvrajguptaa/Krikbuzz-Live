import React from 'react';
import { TrendingUp, Award, Zap, Users } from 'lucide-react';

export function MatchStatsPanel({ match }) {
  if (!match) return null;

  const activeInn =
    match.inningsScorecards?.find((i) => i.innings === match.currentInnings) ||
    match.inningsScorecards?.[0];
  if (!activeInn) return null;

  const allBatters = (match.inningsScorecards || []).flatMap((i) => i.batters || []);
  const allBowlers = (match.inningsScorecards || []).flatMap((i) => i.bowlers || []);

  const topBatter = [...allBatters].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0];
  const topBowler = [...allBowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];

  const allPartnerships = (match.inningsScorecards || []).flatMap((i) => {
    const list = [...(i.partnerships || [])];
    if (i.currentPartnership) list.push(i.currentPartnership);
    return list;
  });
  const bestPship = allPartnerships.sort((a, b) => b.runs - a.runs)[0];

  const projected =
    match.currentInnings === 1
      ? Math.round((activeInn.runRate || 0) * (match.maxOvers || 20))
      : match.target;

  const stats = [
    {
      label: match.currentInnings === 1 ? 'Projected Score' : 'Target Score',
      value: projected ? `${projected}` : '—',
      sub:
        match.currentInnings === 1
          ? `At CRR ${Number(activeInn.runRate || 0).toFixed(2)}`
          : `${match.currentScore?.runsNeeded ?? 0} needed`,
      Icon: TrendingUp,
      accent: 'text-emerald-400',
    },
    {
      label: 'Boundaries',
      value: `${(activeInn.fours || 0) + (activeInn.sixes || 0)}`,
      sub: `${activeInn.fours || 0} fours · ${activeInn.sixes || 0} sixes`,
      Icon: Zap,
      accent: 'text-sky-400',
    },
    {
      label: 'Top Performer',
      value: topBatter && topBatter.runs > 0 ? `${topBatter.runs} (${topBatter.balls})` : '—',
      sub: topBatter && topBatter.runs > 0 ? topBatter.name : 'Innings starting',
      Icon: Award,
      accent: 'text-amber-400',
    },
    {
      label: bestPship && bestPship.runs > 0 ? 'Best Partnership' : 'Best Bowler',
      value:
        bestPship && bestPship.runs > 0
          ? `${bestPship.runs} (${bestPship.balls})`
          : topBowler && topBowler.wickets > 0
            ? `${topBowler.wickets}/${topBowler.runs}`
            : '—',
      sub:
        bestPship && bestPship.runs > 0
          ? bestPship.batters?.map((n) => n.split(' ').pop()).join(' & ')
          : topBowler?.name || '—',
      Icon: Users,
      accent: 'text-lime-400',
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {stats.map(({ label, value, sub, Icon, accent }) => (
        <div key={label} className="broadcast-card p-3.5 sm:p-4 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
              {label}
            </span>
            <Icon className={`h-3.5 w-3.5 shrink-0 ${accent}`} aria-hidden="true" />
          </div>
          <p className="mt-1.5 font-mono text-xl sm:text-2xl font-bold tabular-nums text-slate-900 dark:text-white truncate">
            {value}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {sub}
          </p>
        </div>
      ))}
    </div>
  );
}
