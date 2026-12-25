import React from 'react';
import { Award } from 'lucide-react';
import { useSelector } from 'react-redux';
import { getInitials, getAvatarColorClass } from '../utils/formatters';

export function LeaderboardPanel({ leaderboard = [], myRank }) {
  const { user } = useSelector((s) => s.auth);
  const top3 = leaderboard.slice(0, 3);

  return (
    <div className="broadcast-card overflow-hidden">
      <div className="broadcast-card-header">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-lime-400" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Leaderboard
          </h2>
        </div>
        {myRank && (
          <span className="rounded-full bg-lime-400/15 border border-lime-400/30 px-2.5 py-0.5 font-mono text-[10px] font-bold text-lime-700 dark:text-lime-300 tabular-nums">
            Rank #{myRank.rank}
          </span>
        )}
      </div>

      {leaderboard.length === 0 ? (
        <div className="p-6 text-center space-y-1">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            No settled picks yet
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Predict the next over to claim #1 on the board.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
          {top3.length >= 2 && (
            <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50/70 dark:bg-navy-950/40">
              {top3.map((row, idx) => (
                <div
                  key={row.userId}
                  className={`rounded-xl border p-2 text-center min-w-0 ${
                    idx === 0
                      ? 'border-amber-400/40 bg-amber-400/[0.08]'
                      : 'border-slate-200/80 dark:border-white/[0.06] bg-white/60 dark:bg-white/[0.02]'
                  }`}
                >
                  <div className="text-sm">{idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'}</div>
                  <p className="text-[11px] font-bold text-slate-900 dark:text-white truncate mt-0.5">
                    {row.name}
                  </p>
                  <p className="font-mono text-xs font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {row.totalPoints} pts
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-white/[0.05] text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-2 pl-4 pr-2 font-bold">#</th>
                  <th className="py-2 px-2 font-bold">Fan</th>
                  <th className="py-2 px-2 text-right font-bold">Pts</th>
                  <th className="py-2 pl-2 pr-4 text-right font-bold">Acc</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.04]">
                {leaderboard.slice(0, 10).map((row) => {
                  const isMe = user && row.userId === user.id;
                  return (
                    <tr
                      key={row.userId}
                      className={isMe ? 'bg-emerald-500/10' : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.02]'}
                    >
                      <td className="py-2 pl-4 pr-2 font-mono font-bold tabular-nums text-slate-500 dark:text-slate-400">
                        {row.rank}
                      </td>
                      <td className="py-2 px-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[9px] font-bold ${getAvatarColorClass(row.name)}`}
                          >
                            {getInitials(row.name)}
                          </span>
                          <span className="truncate font-semibold text-slate-900 dark:text-white max-w-[110px]">
                            {row.name}
                            {isMe && (
                              <span className="ml-1 text-[10px] font-normal text-emerald-500">(you)</span>
                            )}
                          </span>
                        </div>
                      </td>
                      <td className="py-2 px-2 text-right font-mono font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {row.totalPoints}
                      </td>
                      <td className="py-2 pl-2 pr-4 text-right">
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {row.accuracy}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
