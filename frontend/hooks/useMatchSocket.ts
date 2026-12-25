'use client';

import { useEffect, useRef } from 'react';
import { getWsUrl, apiFetch } from '@/services/api';
import { useMatchStore } from '@/stores/matchStore';
import { BallEvent, ChatItem } from '@/types/cricket';

export function useMatchSocket(matchId = 'demo') {
  const wsRef = useRef<WebSocket | null>(null);
  const retryRef = useRef(0);
  const {
    applyBall,
    applyBallsBatch,
    setConnected,
    setOfflineMode,
    upsertCommentary,
    addChatMessage,
    setReactionCounts,
    hydrateOfflineCache,
  } = useMatchStore();

  useEffect(() => {
    hydrateOfflineCache(matchId);

    const handleOnline = async () => {
      setOfflineMode(false);
      const since = useMatchStore.getState().lastSeq;
      try {
        const missed = await apiFetch<{ balls: BallEvent[] }>(
          `/matches/${matchId}/balls?since=${since}`,
        );
        if (missed.balls.length > 0) {
          applyBallsBatch(missed.balls);
        }
      } catch {
        // WebSocket reconnect will also replay missed balls
      }
    };
    const handleOffline = () => setOfflineMode(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    if (!navigator.onLine) setOfflineMode(true);

    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (disposed) return;
      const since = useMatchStore.getState().lastSeq;
      const ws = new WebSocket(getWsUrl(matchId, since));
      wsRef.current = ws;

      ws.onopen = () => {
        retryRef.current = 0;
        setConnected(true);
        setOfflineMode(false);
      };

      ws.onmessage = async (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'ball') {
            const ball = data as BallEvent;
            const currentSeq = useMatchStore.getState().lastSeq;
            // Sequence-gap detection & recovery
            if (currentSeq > 0 && ball.seq > currentSeq + 1) {
              try {
                const missed = await apiFetch<{ balls: BallEvent[] }>(
                  `/matches/${matchId}/balls?since=${currentSeq}`,
                );
                applyBallsBatch(missed.balls);
              } catch {
                // fallback to applying current ball
              }
            }
            applyBall(ball);
          } else if (data.type === 'commentary') {
            upsertCommentary(data.ballSeq, data.text, data.generationStatus);
          } else if (data.type === 'chat') {
            addChatMessage(data as ChatItem);
          } else if (data.type === 'reaction' && data.counts) {
            setReactionCounts(data.counts as Record<string, number>, data.emoji as string | undefined);
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onclose = () => {
        setConnected(false);
        if (disposed) return;
        const backoff = Math.min(1000 * Math.pow(2, retryRef.current), 15000);
        retryRef.current += 1;
        reconnectTimer = setTimeout(connect, backoff);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      disposed = true;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [matchId, applyBall, applyBallsBatch, setConnected, setOfflineMode, upsertCommentary, addChatMessage, setReactionCounts, hydrateOfflineCache]);
}
