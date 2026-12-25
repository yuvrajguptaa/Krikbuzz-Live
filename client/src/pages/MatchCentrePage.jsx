import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Radio, ClipboardList, Trophy, MessageSquare, Bot, RefreshCw } from 'lucide-react';
import { matchApi } from '../services/api';
import {
  setMatchSnapshot,
  setLoading,
  setError,
  setLeaderboard,
  setMyPredictions,
  setChatMessages,
  loadMatchCache,
} from '../redux/matchSlice';
import { useMatchWebSocket } from '../hooks/useMatchWebSocket';
import { ScoreboardHeader } from '../components/ScoreboardHeader';
import { MatchStatsPanel } from '../components/MatchStatsPanel';
import { CommentaryFeed } from '../components/CommentaryFeed';
import { ScorecardPanel } from '../components/ScorecardPanel';
import { OverRunChart } from '../components/OverRunChart';
import { PredictionsPanel } from '../components/PredictionsPanel';
import { LeaderboardPanel } from '../components/LeaderboardPanel';
import { FanChatPanel } from '../components/FanChatPanel';
import { AskMatchPanel } from '../components/AskMatchPanel';
import { InningsSummaryCard } from '../components/InningsSummaryCard';

const MOBILE_TABS = [
  { id: 'live', label: 'Live', Icon: Radio },
  { id: 'scorecard', label: 'Scorecard', Icon: ClipboardList },
  { id: 'predictions', label: 'Predict', Icon: Trophy },
  { id: 'chat', label: 'Chat', Icon: MessageSquare },
  { id: 'ask', label: 'AI', Icon: Bot },
];

export function MatchCentrePage() {
  const { id: matchId = 'demo' } = useParams();
  const dispatch = useDispatch();
  const { user } = useSelector((s) => s.auth);
  const {
    match,
    balls,
    lastSeq,
    leaderboard,
    myRank,
    myPredictions,
    chatMessages,
    inningsSummaries,
    connectionStatus,
    lastUpdatedAt,
    isStaleCache,
    loading,
    error,
  } = useSelector((s) => s.match);

  const [mobileTab, setMobileTab] = useState('live');
  const [bootstrapped, setBootstrapped] = useState(false);

  const loadInitialData = async () => {
    dispatch(setLoading(true));
    try {
      const [matchRes, lbRes, chatRes] = await Promise.all([
        matchApi.getMatch(matchId),
        matchApi.getLeaderboard(matchId),
        matchApi.getChat(matchId, 60),
      ]);

      const latestSeq = matchRes.match?.lastSeq || 0;
      const tailSince = Math.max(0, latestSeq - 100);
      const ballsRes = await matchApi.getBallsSince(matchId, tailSince);

      const formattedBalls = (ballsRes.balls || []).map((b) => ({
        ...b,
        score: b.scoreSnapshot,
      }));

      dispatch(
        setMatchSnapshot({
          match: matchRes.match,
          balls: formattedBalls,
          inningsSummaries: matchRes.inningsSummaries || [],
          isStaleCache: false,
        })
      );
      dispatch(setLeaderboard(lbRes));
      dispatch(setChatMessages(chatRes.messages || []));

      if (user) {
        const myPredRes = await matchApi
          .getMyPredictions(matchId)
          .catch(() => ({ predictions: [] }));
        dispatch(setMyPredictions(myPredRes.predictions || []));
      } else {
        dispatch(setMyPredictions([]));
        dispatch(setLeaderboard({ leaderboard: lbRes.leaderboard || [], myRank: null }));
      }
      setBootstrapped(true);
    } catch (err) {
      const cached = loadMatchCache();
      if (cached?.match) {
        dispatch(setMatchSnapshot({ match: cached.match, isStaleCache: true }));
      } else {
        dispatch(setError(err.message));
      }
      setBootstrapped(true);
    }
  };

  useEffect(() => {
    loadInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchId, user?.id]);

  useMatchWebSocket(bootstrapped ? matchId : null, lastSeq);

  if (loading && !match) {
    return (
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-5 space-y-5">
        <div className="skeleton-shimmer h-56 w-full rounded-2xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton-shimmer h-24 w-full" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 skeleton-shimmer h-96" />
          <div className="lg:col-span-4 skeleton-shimmer h-96" />
        </div>
      </div>
    );
  }

  if (error && !match) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <div className="broadcast-card p-8 space-y-4">
          <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Could not load match centre
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{error}</p>
          <button
            onClick={loadInitialData}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-navy-950 hover:bg-emerald-400"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-12 space-y-4 sm:space-y-5">
      <ScoreboardHeader
        match={match}
        balls={balls}
        connectionStatus={connectionStatus}
        lastUpdatedAt={lastUpdatedAt}
        isStaleCache={isStaleCache}
      />

      {inningsSummaries.length > 0 && (
        <InningsSummaryCard summaries={inningsSummaries} />
      )}

      {/* Desktop Multi-Column Broadcast Grid */}
      <div className="hidden lg:grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-5 min-w-0">
          <MatchStatsPanel match={match} />
          <OverRunChart match={match} />
          <CommentaryFeed balls={balls} />
          <ScorecardPanel match={match} />
        </div>

        <div className="lg:col-span-4 space-y-5 min-w-0">
          <PredictionsPanel
            matchId={matchId}
            match={match}
            myPredictions={myPredictions}
          />
          <LeaderboardPanel leaderboard={leaderboard} myRank={myRank} />
          <FanChatPanel matchId={matchId} messages={chatMessages} />
          <AskMatchPanel matchId={matchId} />
        </div>
      </div>

      {/* Tablet & Mobile Tabbed Experience */}
      <div className="lg:hidden space-y-4 min-w-0">
        {mobileTab === 'live' && (
          <>
            <MatchStatsPanel match={match} />
            <OverRunChart match={match} />
            <CommentaryFeed balls={balls} />
          </>
        )}
        {mobileTab === 'scorecard' && <ScorecardPanel match={match} />}
        {mobileTab === 'predictions' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <PredictionsPanel
              matchId={matchId}
              match={match}
              myPredictions={myPredictions}
            />
            <LeaderboardPanel leaderboard={leaderboard} myRank={myRank} />
          </div>
        )}
        {mobileTab === 'chat' && (
          <FanChatPanel matchId={matchId} messages={chatMessages} />
        )}
        {mobileTab === 'ask' && <AskMatchPanel matchId={matchId} />}
      </div>

      {/* Sticky Mobile Bottom Tab Bar */}
      <nav
        aria-label="Match Centre mobile tabs"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 dark:border-white/[0.08] bg-white/95 dark:bg-navy-950/95 backdrop-blur-xl pb-safe"
      >
        <div className="grid grid-cols-5 h-16 pt-1">
          {MOBILE_TABS.map(({ id, label, Icon }) => {
            const active = mobileTab === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setMobileTab(id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-bold transition-colors ${
                  active
                    ? 'text-emerald-500'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {active && (
                  <span className="absolute top-0 h-0.5 w-8 rounded-full bg-emerald-400" />
                )}
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
