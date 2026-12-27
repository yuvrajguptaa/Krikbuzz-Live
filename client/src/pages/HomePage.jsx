import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ArrowRight, Radio, Zap, Trophy, Bot, ShieldCheck, Activity } from 'lucide-react';
import { matchApi } from '../services/api';
import { TeamCrest } from '../components/TeamCrest';
import { BallBadge } from '../components/BallBadge';
import { RealLiveScoresCard } from '../components/RealLiveScoresCard';

export function HomePage() {
  const { user } = useSelector((s) => s.auth);
  const [match, setMatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await matchApi.listMatches();
        if (active) {
          setMatch(res.matches?.[0] || null);
          setError('');
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    const timer = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const score = match?.currentScore;
  const inn1 = match?.inningsScorecards?.find((i) => i.innings === 1);
  const inn2 = match?.inningsScorecards?.find((i) => i.innings === 2);
  const teamA = match?.teams?.teamA?.name || 'India';
  const teamB = match?.teams?.teamB?.name || 'Australia';
  const allBatters = (match?.inningsScorecards || []).flatMap((i) => i.batters || []);
  const topBatter = [...allBatters].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0];
  const allBowlers = (match?.inningsScorecards || []).flatMap((i) => i.bowlers || []);
  const topBowler = [...allBowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-14 space-y-12 sm:space-y-16">
      {/* Hero + Live Featured Broadcast Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        <div className="lg:col-span-6 space-y-5 min-w-0">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            <Radio className="h-3.5 w-3.5 text-lime-400 animate-pulse" />
            Live T20 Broadcast · Simulated
          </div>

          <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.06]">
            Cricket intelligence,{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-lime-300">
              ball by ball.
            </span>
          </h1>

          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
            Stream every delivery over native WebSockets with lossless reconnect replay,
            live over predictions, AI-moderated fan chat, and strictly grounded match stats.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/match/demo"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-extrabold text-navy-950 hover:bg-emerald-400 transition-all shadow-glow"
            >
              Watch Live Match
              <ArrowRight className="h-4 w-4" />
            </Link>
            {user ? (
              user.role === 'admin' ? (
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/[0.04] px-5 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:border-emerald-500/50 transition-colors"
                >
                  Admin Ops
                </Link>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                  Signed in as {user.name}
                </span>
              )
            ) : (
              <Link
                to="/signup"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/[0.04] px-5 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:border-emerald-500/50 transition-colors"
              >
                Join Free
              </Link>
            )}
          </div>
        </div>

        {/* Featured Match Broadcast Card */}
        <div className="lg:col-span-6 min-w-0">
          <div className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-navy-900 shadow-2xl dark:shadow-broadcast overflow-hidden">
            <div className="h-1 bg-gradient-to-r from-emerald-500 via-lime-400 to-sky-500" />
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-white/[0.06] bg-slate-50/90 dark:bg-navy-950/60 px-5 py-2.5">
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-red-500 dark:text-red-400">
                <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
                Live Match Centre
              </div>
              {match && (
                <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                  C{match.cycle} · SEQ #{match.lastSeq}
                </span>
              )}
            </div>

            {loading ? (
              <div className="p-6 space-y-4">
                <div className="skeleton-shimmer h-12 w-full" />
                <div className="skeleton-shimmer h-12 w-full" />
                <div className="skeleton-shimmer h-16 w-full" />
              </div>
            ) : error ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-sm font-semibold text-red-500">Live feed temporarily unreachable</p>
                <p className="text-xs text-slate-500">{error}</p>
              </div>
            ) : match ? (
              <div className="p-5 sm:p-6 space-y-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/70 dark:border-white/[0.06] bg-slate-50/70 dark:bg-white/[0.025] px-4 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <TeamCrest teamName={teamA} size="md" />
                      <span className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                        {teamA}
                      </span>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <span className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                        {inn1 ? `${inn1.runs}/${inn1.wickets}` : '—'}
                      </span>
                      {inn1 && (
                        <span className="ml-1.5 text-xs text-slate-500 dark:text-slate-400">
                          ({inn1.overs})
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/70 dark:border-white/[0.06] bg-slate-50/70 dark:bg-white/[0.025] px-4 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <TeamCrest teamName={teamB} size="md" />
                      <span className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                        {teamB}
                      </span>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <span className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                        {inn2 ? `${inn2.runs}/${inn2.wickets}` : 'Yet to bat'}
                      </span>
                      {inn2 && (
                        <span className="ml-1.5 text-xs text-slate-500 dark:text-slate-400">
                          ({inn2.overs})
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {match.result || match.statusText}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-slate-500 dark:text-slate-400">
                    <Activity className="h-3 w-3 text-emerald-500" />
                    CRR {Number(score?.runRate || 0).toFixed(2)}
                  </span>
                </div>

                {score?.recentBalls?.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {score.recentBalls.slice(-8).map((lbl, idx) => (
                      <BallBadge key={`${idx}-${lbl}`} label={lbl} size="sm" />
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
                  <div className="rounded-xl bg-slate-100/70 dark:bg-navy-950/50 border border-slate-200/70 dark:border-white/[0.06] px-3 py-2">
                    <p className="text-[10px] uppercase font-bold text-slate-500">Top Scorer</p>
                    <p className="font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                      {topBatter && topBatter.runs > 0
                        ? `${topBatter.name} · ${topBatter.runs}`
                        : 'Live soon'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-100/70 dark:bg-navy-950/50 border border-slate-200/70 dark:border-white/[0.06] px-3 py-2">
                    <p className="text-[10px] uppercase font-bold text-slate-500">Top Bowler</p>
                    <p className="font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                      {topBowler && topBowler.wickets > 0
                        ? `${topBowler.name} · ${topBowler.wickets}/${topBowler.runs}`
                        : 'No wickets yet'}
                    </p>
                  </div>
                </div>

                <Link
                  to="/match/demo"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-emerald-500 py-3 text-sm font-extrabold text-white dark:text-navy-950 hover:bg-slate-800 dark:hover:bg-emerald-400 transition-colors"
                >
                  Open Full Match Centre
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            ) : (
              <div className="p-8 text-center text-sm text-slate-500">
                Initializing demo match...
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Real-World CricketData.org Live Scores (SSE + 15m Shared Cache) */}
      <RealLiveScoresCard />

      {/* Pillars */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            icon: Zap,
            title: 'Lossless WS Replay',
            desc: 'Watermark + live buffering guarantees every missed ball replays in strict order.',
          },
          {
            icon: Trophy,
            title: 'Over Predictions',
            desc: 'Pick 0–5, 6–10, or 11+ runs before each over starts with idempotent scoring.',
          },
          {
            icon: ShieldCheck,
            title: 'AI-Safe Fan Chat',
            desc: 'Sliding-window 5/10s limiter and fail-closed English/Hinglish moderation.',
          },
          {
            icon: Bot,
            title: 'Grounded Match AI',
            desc: 'Allowlisted DB analytics ensure exact numbers and zero hallucinated stats.',
          },
        ].map(({ icon: Icon, title, desc }) => (
          <div key={title} className="broadcast-card p-5 space-y-2.5">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/20 text-emerald-500">
              <Icon className="h-5 w-5" />
            </div>
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {title}
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
