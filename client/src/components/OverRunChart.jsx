import React, { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { BarChart3, TrendingUp } from 'lucide-react';

export function OverRunChart({ match }) {
  const [mode, setMode] = useState('manhattan'); // 'manhattan' | 'worm'

  const inn1 = match?.inningsScorecards?.find((i) => i.innings === 1);
  const inn2 = match?.inningsScorecards?.find((i) => i.innings === 2);
  const activeInn =
    match?.inningsScorecards?.find((i) => i.innings === match?.currentInnings) || inn1;

  const manhattanData = (activeInn?.oversSummary || []).map((o) => ({
    over: `${o.over}`,
    label: `Ov ${o.over}`,
    runs: o.runs,
    wickets: o.wickets,
    bowler: o.bowler,
  }));

  // Build cumulative worm chart comparing both innings
  const maxOversCount = Math.max(
    inn1?.oversSummary?.length || 0,
    inn2?.oversSummary?.length || 0
  );
  let cum1 = 0;
  let cum2 = 0;
  const wormData = [];
  for (let i = 1; i <= maxOversCount; i++) {
    const o1 = inn1?.oversSummary?.find((o) => o.over === i);
    const o2 = inn2?.oversSummary?.find((o) => o.over === i);
    const row = { over: `${i}`, label: `Ov ${i}` };
    if (o1) {
      cum1 += o1.runs;
      row.team1 = cum1;
    }
    if (o2) {
      cum2 += o2.runs;
      row.team2 = cum2;
    }
    wormData.push(row);
  }

  return (
    <div className="broadcast-card overflow-hidden">
      <div className="broadcast-card-header flex-wrap">
        <div className="flex items-center gap-2">
          {mode === 'manhattan' ? (
            <BarChart3 className="h-4 w-4 text-emerald-500" aria-hidden="true" />
          ) : (
            <TrendingUp className="h-4 w-4 text-emerald-500" aria-hidden="true" />
          )}
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            {mode === 'manhattan' ? 'Runs per Over' : 'Cumulative Worm'}
          </h2>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-white/[0.05] p-0.5 border border-slate-200/70 dark:border-white/[0.06]">
          <button
            type="button"
            aria-pressed={mode === 'manhattan'}
            onClick={() => setMode('manhattan')}
            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all ${
              mode === 'manhattan'
                ? 'bg-emerald-500 text-navy-950 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Manhattan
          </button>
          <button
            type="button"
            aria-pressed={mode === 'worm'}
            onClick={() => setMode('worm')}
            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all ${
              mode === 'worm'
                ? 'bg-emerald-500 text-navy-950 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Worm
          </button>
        </div>
      </div>

      <div className="p-4">
        {manhattanData.length === 0 ? (
          <div className="flex h-52 items-center justify-center text-xs text-slate-500 dark:text-slate-400">
            Chart populates automatically after the first delivery.
          </div>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {mode === 'manhattan' ? (
                <BarChart data={manhattanData} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis
                    dataKey="over"
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(16,185,129,0.08)' }}
                    contentStyle={{
                      backgroundColor: '#0b121e',
                      borderColor: 'rgba(255,255,255,0.1)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                    labelFormatter={(lbl) => `Over ${lbl}`}
                    formatter={(value, _name, props) => [
                      `${value} runs · ${props.payload.wickets} wkt${props.payload.wickets === 1 ? '' : 's'}`,
                      props.payload.bowler || 'Bowler',
                    ]}
                  />
                  <Bar dataKey="runs" radius={[6, 6, 0, 0]} maxBarSize={32}>
                    {manhattanData.map((entry, idx) => (
                      <Cell
                        key={`bar-${idx}`}
                        fill={
                          entry.wickets > 0
                            ? '#ef4444'
                            : entry.runs >= 11
                              ? '#a3e635'
                              : '#10b981'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              ) : (
                <AreaChart data={wormData} margin={{ top: 8, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradTeam1" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradTeam2" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis
                    dataKey="over"
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b121e',
                      borderColor: 'rgba(255,255,255,0.1)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                    labelFormatter={(lbl) => `After Over ${lbl}`}
                  />
                  {inn1 && (
                    <Area
                      type="monotone"
                      dataKey="team1"
                      name={inn1.battingTeam}
                      stroke="#10b981"
                      strokeWidth={2.5}
                      fill="url(#gradTeam1)"
                    />
                  )}
                  {inn2 && (
                    <Area
                      type="monotone"
                      dataKey="team2"
                      name={inn2.battingTeam}
                      stroke="#f59e0b"
                      strokeWidth={2.5}
                      fill="url(#gradTeam2)"
                    />
                  )}
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        )}

        {/* Compact legend */}
        {manhattanData.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-4 text-[10px] font-medium text-slate-500 dark:text-slate-400">
            {mode === 'manhattan' ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Standard Over
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-lime-400" /> Big Over (11+)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-red-500" /> Wicket Taken
                </span>
              </>
            ) : (
              <>
                {inn1 && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> {inn1.battingTeam}
                  </span>
                )}
                {inn2 && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> {inn2.battingTeam}
                  </span>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
