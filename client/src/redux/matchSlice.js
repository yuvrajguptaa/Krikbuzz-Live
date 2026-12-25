import { createSlice } from '@reduxjs/toolkit';

const CACHE_KEY = 'krikbuzz_cached_match_demo';

function saveMatchCache(match) {
  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ match, cachedAt: new Date().toISOString() })
    );
  } catch {
    // ignore storage quota errors
  }
}

export function loadMatchCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const initialState = {
  match: null,
  balls: [],
  lastSeq: 0,
  leaderboard: [],
  myRank: null,
  myPredictions: [],
  chatMessages: [],
  inningsSummaries: [],
  connectionStatus: 'connecting', // 'connected' | 'reconnecting' | 'catching_up' | 'offline' | 'connecting'
  lastUpdatedAt: null,
  isStaleCache: false,
  loading: true,
  error: null,
};

const matchSlice = createSlice({
  name: 'match',
  initialState,
  reducers: {
    setMatchSnapshot(state, action) {
      const { match, balls = [], inningsSummaries = [], isStaleCache = false } = action.payload;
      state.match = match;
      state.loading = false;
      state.error = null;
      state.isStaleCache = isStaleCache;
      if (inningsSummaries.length) {
        state.inningsSummaries = inningsSummaries;
      }
      if (balls.length) {
        // Deduplicate & sort strictly ascending
        const map = new Map();
        for (const b of balls) {
          if (b?.seq) map.set(b.seq, b);
        }
        const sorted = Array.from(map.values()).sort((a, b) => a.seq - b.seq);
        state.balls = sorted.slice(-150);
        state.lastSeq = Math.max(state.lastSeq, sorted[sorted.length - 1]?.seq || 0);
      } else if (match?.lastSeq) {
        state.lastSeq = Math.max(state.lastSeq, match.lastSeq);
      }
      state.lastUpdatedAt = new Date().toISOString();
      if (!isStaleCache && match) saveMatchCache(match);
    },
    setLoading(state, action) {
      state.loading = action.payload;
    },
    setError(state, action) {
      state.error = action.payload;
      state.loading = false;
    },
    setConnectionStatus(state, action) {
      state.connectionStatus = action.payload;
    },
    applyBallEvent(state, action) {
      const ball = action.payload;
      if (!ball || typeof ball.seq !== 'number') return;

      // Strict deduplication: only accept unseen ball events
      const existsIdx = state.balls.findIndex((b) => b.seq === ball.seq);
      if (existsIdx !== -1) return;

      const updatedBalls = [...state.balls, ball].sort((a, b) => a.seq - b.seq);
      state.balls = updatedBalls.slice(-150);

      // Advance sequence cursor ONLY after processing ball event
      if (ball.seq > state.lastSeq) {
        state.lastSeq = ball.seq;
      }

      if (state.match && ball.score) {
        state.match.currentScore = {
          ...state.match.currentScore,
          ...ball.score,
          striker: ball.batter || state.match.currentScore.striker,
          currentBowler: ball.bowler || state.match.currentScore.currentBowler,
        };
        state.match.lastSeq = Math.max(state.match.lastSeq || 0, ball.seq);
        saveMatchCache(state.match);
      }

      state.isStaleCache = false;
      state.lastUpdatedAt = new Date().toISOString();
    },
    applyMatchUpdate(state, action) {
      const evt = action.payload;
      if (!state.match) return;
      state.match = {
        ...state.match,
        cycle: evt.cycle ?? state.match.cycle,
        currentInnings: evt.currentInnings ?? state.match.currentInnings,
        status: evt.status ?? state.match.status,
        statusText: evt.statusText ?? state.match.statusText,
        result: evt.result ?? state.match.result,
        winner: evt.winner ?? state.match.winner,
        target: evt.target ?? state.match.target,
        lastSeq: Math.max(state.match.lastSeq || 0, evt.lastSeq || 0),
        currentScore: evt.currentScore ?? state.match.currentScore,
        inningsScorecards: evt.inningsScorecards ?? state.match.inningsScorecards,
        predictionWindow: evt.predictionWindow ?? state.match.predictionWindow,
      };
      state.lastUpdatedAt = new Date().toISOString();
      state.isStaleCache = false;
      saveMatchCache(state.match);
    },
    applyPredictionWindow(state, action) {
      if (!state.match) return;
      state.match.predictionWindow = action.payload.predictionWindow;
    },
    applyCommentaryEvent(state, action) {
      const { seq, commentary, commentaryStatus, commentaryProvider } = action.payload;
      const target = state.balls.find((b) => b.seq === seq);
      if (target) {
        target.commentary = commentary;
        target.commentaryStatus = commentaryStatus;
        target.commentaryProvider = commentaryProvider || target.commentaryProvider;
      }
    },
    setLeaderboard(state, action) {
      const list = action.payload.leaderboard || [];
      state.leaderboard = list;
      if ('myRank' in action.payload) {
        state.myRank = action.payload.myRank;
      } else if (action.payload.currentUserId) {
        state.myRank = list.find((e) => e.userId === action.payload.currentUserId) || null;
      }
    },
    setMyPredictions(state, action) {
      state.myPredictions = action.payload || [];
    },
    addMyPrediction(state, action) {
      state.myPredictions = [action.payload, ...state.myPredictions];
    },
    setChatMessages(state, action) {
      state.chatMessages = action.payload || [];
    },
    appendChatMessage(state, action) {
      const msg = action.payload;
      if (!msg?.id) return;
      if (state.chatMessages.some((m) => m.id === msg.id)) return;
      state.chatMessages = [...state.chatMessages, msg].slice(-120);
    },
    upsertInningsSummary(state, action) {
      const summary = action.payload;
      if (!summary) return;
      const idx = state.inningsSummaries.findIndex(
        (s) => s.cycle === summary.cycle && s.innings === summary.innings
      );
      if (idx !== -1) state.inningsSummaries[idx] = summary;
      else state.inningsSummaries.push(summary);
    },
  },
});

export const {
  setMatchSnapshot,
  setLoading,
  setError,
  setConnectionStatus,
  applyBallEvent,
  applyMatchUpdate,
  applyPredictionWindow,
  applyCommentaryEvent,
  setLeaderboard,
  setMyPredictions,
  addMyPrediction,
  setChatMessages,
  appendChatMessage,
  upsertInningsSummary,
} = matchSlice.actions;

export default matchSlice.reducer;
