import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame, Target, Activity, Radio, Sparkles } from 'lucide-react';
import { ConnectionBadge } from './ConnectionBadge';
import { BallBadge } from './BallBadge';
import { TeamCrest } from './TeamCrest';

export function ScoreboardHeader({
  match,
  balls = [],
  connectionStatus,
  lastUpdatedAt,
  isStaleCache,
}) {
  const [flashEvent, setFlashEvent] = useState(null);
  const lastSeenSeqRef = useRef(null);

  const latestBall = balls.length > 0 ? balls[balls.length - 1] : null;

  useEffect(() => {
    if (!latestBall) return;
    if (lastSeenSeqRef.current === null) {
      lastSeenSeqRef.current = latestBall.seq;
      return;
    }
    if (latestBall.seq <= lastSeenSeqRef.current) return;
    lastSeenSeqRef.current = latestBall.seq;

    let type = null;
    if (latestBall.isWicket) {
      type = { label: 'WICKET!', sub: `${latestBall.batter} dismissed`, cls: 'from-red-500/25 via-red-500/10 to-transparent border-red-500/40 text-red-400' };
    } else if (latestBall.batterRuns === 6) {
      type = { label: 'MAXIMUM · SIX!', sub: `${latestBall.batter} clears the rope`, cls: 'from-emerald-500/25 via-emerald-500/10 to-transparent border-emerald-400/50 text-lime-300' };
    } else if (latestBall.batterRuns === 4) {
      type = { label: 'BOUNDARY · FOUR!', sub: `${latestBall.batter} finds the gap`, cls: 'from-sky-500/25 via-sky-500/10 to-transparent border-sky-400/40 text-sky-300' };
    }

    if (type) {
      setFlashEvent(type);
      const t = setTimeout(() => setFlashEvent(null), 2600);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [latestBall]);

  if (!match) return null;

  const score = match.currentScore || {};
  const inn1 = match.inningsScorecards?.find((i) => i.innings === 1);
  const inn2 = match.inningsScorecards?.find((i) => i.innings === 2);
  const activeInn =
    match.inningsScorecards?.find((i) => i.innings === match.currentInnings) || inn1;

  const batters = activeInn?.batters || [];
  const strikerObj = batters.find((b) => b.name === score.striker);
  const nonStrikerObj = batters.find((b) => b.name === score.nonStriker);
  const bowlerObj = (activeInn?.bowlers || []).find((b) => b.name === score.currentBowler);
  const partnership = activeInn?.currentPartnership;
  const recentBalls = score.recentBalls || [];

  const maxBalls = (match.maxOvers || 20) * 6;
  const progressPct =
    match.currentInnings === 2 && score.target
      ? Math.min(100, Math.round(((score.runs || 0) / score.target) * 100))
      : Math.min(100, Math.round(((score.legalBalls || 0) / maxBalls) * 100));

  const teamA = match.teams?.teamA?.name || 'India';
  const teamB = match.teams?.teamB?.name || 'Australia';
  const isTeamABatting = score.battingTeam === teamA;

  return (
    <section
      aria-label="Live Match Scoreboard"
      className="relative rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-navy-900 shadow-lg dark:shadow-broadcast overflow-hidden"
    >
      {/* Subtle broadcast top accent rail */}
      <div className="h-1 w-full bg-gradient-to-r from-emerald-500 via-lime-400 to-sky-500 opacity-90" />

      {/* Top Meta Ticker */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/[0.06] bg-slate-50/90 dark:bg-navy-950/60 px-3 sm:px-5 py-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 border border-red-500/35 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
            <Radio className="h-3 w-3 animate-pulse" aria-hidden="true" />
            {match.status === 'completed'
              ? 'Final'
              : match.status === 'innings_break'
                ? 'Break'
                : 'Live T20'}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 border border-amber-500/25 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
            <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
            Simulated · C{match.cycle}
          </span>
          <span className="hidden md:inline text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            SEQ #{match.lastSeq}
          </span>
        </div>

        <ConnectionBadge
          status={connectionStatus}
          lastUpdatedAt={lastUpdatedAt}
          isStaleCache={isStaleCache}
        />
      </div>

      {/* Live 4 / 6 / Wicket Broadcast Banner */}
      <AnimatePresence>
        {flashEvent && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className={`border-b bg-gradient-to-r px-4 sm:px-6 py-2 flex items-center justify-between ${flashEvent.cls}`}
          >
            <span className="font-display text-sm sm:text-base font-extrabold tracking-wide">
              {flashEvent.label}
            </span>
            <span className="text-xs font-medium text-slate-200 truncate ml-3">
              {flashEvent.sub}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Broadcast Score Area */}
      <div className="p-4 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-center">
          {/* Dual Team Scoreboard */}
          <div className="lg:col-span-7 space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="truncate font-medium">
                {match.venue || 'Virtual Broadcast Stadium'}
              </span>
              <span className="font-mono text-[11px] shrink-0">
                Innings {match.currentInnings} of 2
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" aria-live="polite" aria-atomic="true">
              {/* Team A */}
              <div
                className={`rounded-xl border px-3.5 py-3 transition-all ${
                  isTeamABatting
                    ? 'border-emerald-500/40 bg-emerald-500/[0.07] dark:bg-emerald-500/[0.08]'
                    : 'border-slate-200/80 dark:border-white/[0.06] bg-slate-50/60 dark:bg-white/[0.02]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <TeamCrest teamName={teamA} size="md" />
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                        {teamA}
                      </p>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        {isTeamABatting ? 'Batting' : inn1 ? 'Completed' : 'Yet to bat'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <motion.div
                      key={`A-${inn1?.runs ?? 0}-${inn1?.wickets ?? 0}`}
                      initial={isTeamABatting ? { scale: 1.08, color: '#a3e635' } : false}
                      animate={{ scale: 1, color: '' }}
                      transition={{ duration: 0.28 }}
                      className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-white"
                    >
                      {inn1 ? `${inn1.runs}/${inn1.wickets}` : '—'}
                    </motion.div>
                    {inn1 && (
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {inn1.overs} ov
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Team B */}
              <div
                className={`rounded-xl border px-3.5 py-3 transition-all ${
                  !isTeamABatting
                    ? 'border-emerald-500/40 bg-emerald-500/[0.07] dark:bg-emerald-500/[0.08]'
                    : 'border-slate-200/80 dark:border-white/[0.06] bg-slate-50/60 dark:bg-white/[0.02]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <TeamCrest teamName={teamB} size="md" />
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                        {teamB}
                      </p>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                        {!isTeamABatting
                          ? 'Chasing'
                          : match.target
                            ? `Target ${match.target}`
                            : 'Yet to bat'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <motion.div
                      key={`B-${inn2?.runs ?? 0}-${inn2?.wickets ?? 0}`}
                      initial={!isTeamABatting ? { scale: 1.08, color: '#a3e635' } : false}
                      animate={{ scale: 1, color: '' }}
                      transition={{ duration: 0.28 }}
                      className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-white"
                    >
                      {inn2 ? `${inn2.runs}/${inn2.wickets}` : '—'}
                    </motion.div>
                    {inn2 && (
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {inn2.overs} ov
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Live Status Line + Progress Bar */}
            <div className="space-y-1.5 pt-0.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs sm:text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                  {match.result || match.statusText}
                </p>
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {match.currentInnings === 2 && score.target
                    ? `${progressPct}% of target`
                    : `${score.overs || '0.0'} / ${match.maxOvers || 20} ov`}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                <motion.div
                  initial={false}
                  animate={{ width: `${progressPct}%` }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-lime-400"
                />
              </div>
            </div>
          </div>

          {/* Right Rate KPI Cards */}
          <div className="lg:col-span-5 grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.07] bg-slate-50/80 dark:bg-navy-950/50 p-3 sm:p-3.5 text-center sm:text-left">
              <div className="flex items-center justify-center sm:justify-start gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Activity className="h-3 w-3 text-emerald-500" />
                CRR
              </div>
              <div className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {Number(score.runRate || 0).toFixed(2)}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 hidden sm:block">
                Current Rate
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.07] bg-slate-50/80 dark:bg-navy-950/50 p-3 sm:p-3.5 text-center sm:text-left">
              <div className="flex items-center justify-center sm:justify-start gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Flame className="h-3 w-3 text-amber-500" />
                RRR
              </div>
              <div className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {match.currentInnings === 2 && score.target
                  ? Number(score.requiredRunRate || 0).toFixed(2)
                  : '—'}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 hidden sm:block">
                Required Rate
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.07] bg-slate-50/80 dark:bg-navy-950/50 p-3 sm:p-3.5 text-center sm:text-left">
              <div className="flex items-center justify-center sm:justify-start gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Target className="h-3 w-3 text-sky-400" />
                Target
              </div>
              <div className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {score.target ?? '—'}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 hidden sm:block truncate">
                {score.runsNeeded !== null && score.runsNeeded !== undefined
                  ? `Need ${score.runsNeeded}`
                  : '1st Innings'}
              </div>
            </div>
          </div>
        </div>

        {/* Lower Live Strip: Batters, Bowler, Recent Balls */}
        <div className="mt-5 pt-4 border-t border-slate-200/80 dark:border-white/[0.06] grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Active Batters */}
          <div className="md:col-span-5 space-y-1.5 min-w-0">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <span>Batters</span>
              {partnership && (
                <span className="font-mono text-emerald-600 dark:text-emerald-400 normal-case">
                  P&apos;ship: {partnership.runs} ({partnership.balls})
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {strikerObj && (
                <div className="rounded-xl bg-emerald-500/[0.09] border border-emerald-500/25 px-3 py-2 flex items-center justify-between gap-2 min-w-0">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {strikerObj.name} <span className="text-lime-500">*</span>
                    </p>
                    <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      SR {Number(strikerObj.strikeRate || 0).toFixed(0)} · {strikerObj.fours}×4 {strikerObj.sixes}×6
                    </p>
                  </div>
                  <div className="text-right shrink-0 font-mono tabular-nums">
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {strikerObj.runs}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 ml-0.5">
                      ({strikerObj.balls})
                    </span>
                  </div>
                </div>
              )}
              {nonStrikerObj && (
                <div className="rounded-xl bg-slate-100/70 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] px-3 py-2 flex items-center justify-between gap-2 min-w-0">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {nonStrikerObj.name}
                    </p>
                    <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      SR {Number(nonStrikerObj.strikeRate || 0).toFixed(0)} · {nonStrikerObj.fours}×4 {nonStrikerObj.sixes}×6
                    </p>
                  </div>
                  <div className="text-right shrink-0 font-mono tabular-nums">
                    <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                      {nonStrikerObj.runs}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 ml-0.5">
                      ({nonStrikerObj.balls})
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Current Bowler */}
          <div className="md:col-span-3 space-y-1.5 min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Current Bowler
            </p>
            {bowlerObj ? (
              <div className="rounded-xl bg-slate-100/70 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {bowlerObj.name}
                  </p>
                  <span className="font-mono text-sm font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                    {bowlerObj.wickets}/{bowlerObj.runs}
                  </span>
                </div>
                <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                  {bowlerObj.overs} ov · Econ {Number(bowlerObj.economy || 0).toFixed(2)}
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Awaiting bowler...</p>
            )}
          </div>

          {/* Recent Deliveries Strip */}
          <div className="md:col-span-4 space-y-1.5 min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Recent Deliveries
            </p>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 min-h-[38px]">
              {recentBalls.length === 0 ? (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  First delivery incoming...
                </span>
              ) : (
                recentBalls.map((lbl, idx) => (
                  <BallBadge key={`${idx}-${lbl}`} label={lbl} size="md" />
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
