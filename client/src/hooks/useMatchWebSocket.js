import { useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { WS_BASE_URL, matchApi } from '../services/api';
import {
  setConnectionStatus,
  applyBallEvent,
  applyMatchUpdate,
  applyPredictionWindow,
  applyCommentaryEvent,
  setLeaderboard,
  appendChatMessage,
  upsertInningsSummary,
} from '../redux/matchSlice';

/**
 * Native WebSocket hook with:
 * - Exponential backoff reconnection
 * - Sequence cursor tracking (only advances after processing ball events)
 * - Gap detection & REST catch-up recovery
 * - Online/offline network listeners
 */
export function useMatchWebSocket(matchId, initialLastSeq = 0) {
  const dispatch = useDispatch();
  const lastSeqRef = useRef(initialLastSeq);
  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const attemptRef = useRef(0);
  const mountedRef = useRef(true);
  const gapRecoveringRef = useRef(false);

  useEffect(() => {
    if (initialLastSeq > lastSeqRef.current) {
      lastSeqRef.current = initialLastSeq;
    }
  }, [initialLastSeq]);

  useEffect(() => {
    mountedRef.current = true;
    if (!matchId) return undefined;

    const recoverGap = async (sinceSeq) => {
      if (gapRecoveringRef.current) return;
      gapRecoveringRef.current = true;
      dispatch(setConnectionStatus('catching_up'));
      try {
        const res = await matchApi.getBallsSince(matchId, sinceSeq);
        const missed = (res.balls || []).sort((a, b) => a.seq - b.seq);
        for (const ball of missed) {
          dispatch(applyBallEvent({ ...ball, score: ball.scoreSnapshot }));
          if (ball.seq > lastSeqRef.current) {
            lastSeqRef.current = ball.seq;
          }
        }
        dispatch(setConnectionStatus('connected'));
      } catch {
        // Will retry on next reconnect
      } finally {
        gapRecoveringRef.current = false;
      }
    };

    const connect = () => {
      if (!mountedRef.current) return;
      if (!navigator.onLine) {
        dispatch(setConnectionStatus('offline'));
        return;
      }

      const since = lastSeqRef.current;
      const wsUrl = `${WS_BASE_URL}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}`;
      dispatch(setConnectionStatus(attemptRef.current > 0 ? 'reconnecting' : 'connecting'));

      let ws;
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        scheduleReconnect();
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        if (!mountedRef.current) return;
        attemptRef.current = 0;
      };

      ws.onmessage = (event) => {
        if (!mountedRef.current) return;
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        switch (msg.type) {
          case 'replay_start':
            dispatch(setConnectionStatus('catching_up'));
            break;

          case 'replay_complete':
            dispatch(setConnectionStatus('connected'));
            break;

          case 'connected':
            dispatch(setConnectionStatus('connected'));
            break;

          case 'ball': {
            const hasGap =
              lastSeqRef.current > 0 &&
              typeof msg.seq === 'number' &&
              msg.seq > lastSeqRef.current + 1 &&
              !msg.replayed;

            dispatch(applyBallEvent(msg));

            if (hasGap) {
              // Do NOT advance cursor past the gap; recoverGap advances contiguously after filling missing balls
              recoverGap(lastSeqRef.current);
            } else if (typeof msg.seq === 'number' && msg.seq > lastSeqRef.current) {
              // Advance cursor ONLY after contiguous ball event has been processed
              lastSeqRef.current = msg.seq;
            }
            break;
          }

          case 'commentary':
            dispatch(applyCommentaryEvent(msg));
            break;

          case 'match_update':
            dispatch(applyMatchUpdate(msg));
            break;

          case 'prediction_window':
            dispatch(applyPredictionWindow(msg));
            break;

          case 'leaderboard': {
            let currentUserId = null;
            try {
              const rawUser = localStorage.getItem('krikbuzz_user');
              currentUserId = rawUser ? JSON.parse(rawUser)?.id : null;
            } catch {
              currentUserId = null;
            }
            dispatch(
              setLeaderboard({
                leaderboard: msg.leaderboard,
                currentUserId,
              })
            );
            break;
          }

          case 'chat':
            if (msg.message) {
              dispatch(appendChatMessage(msg.message));
            }
            break;

          case 'innings_summary':
            if (msg.summary) {
              dispatch(upsertInningsSummary(msg.summary));
            }
            break;

          default:
            break;
        }
      };

      ws.onclose = () => {
        if (!mountedRef.current) return;
        if (!navigator.onLine) {
          dispatch(setConnectionStatus('offline'));
          return;
        }
        scheduleReconnect();
      };

      ws.onerror = () => {
        // onclose handles reconnect
      };
    };

    const scheduleReconnect = () => {
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      attemptRef.current += 1;
      const delay = Math.min(1000 * Math.pow(2, attemptRef.current - 1), 15000);
      dispatch(setConnectionStatus('reconnecting'));
      reconnectTimerRef.current = setTimeout(connect, delay);
    };

    const handleOnline = () => {
      attemptRef.current = 0;
      connect();
    };
    const handleOffline = () => {
      dispatch(setConnectionStatus('offline'));
      wsRef.current?.close();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    connect();

    return () => {
      mountedRef.current = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
    };
  }, [matchId, dispatch]);
}
