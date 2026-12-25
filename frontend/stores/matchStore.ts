import { create } from 'zustand';
import { BallEvent, ChatItem, CommentaryItem } from '@/types/cricket';
import { loadOfflineCache, saveOfflineCache } from '@/services/offlineDb';

interface MatchState {
  connected: boolean;
  offlineMode: boolean;
  lastSeq: number;
  balls: BallEvent[];
  commentaryBySeq: Record<number, CommentaryItem>;
  chatMessages: ChatItem[];
  reactionCounts: Record<string, number>;
  lastReactionEvent: { emoji: string; ts: number } | null;
  setConnected: (connected: boolean) => void;
  setOfflineMode: (offline: boolean) => void;
  applyBall: (ball: BallEvent) => void;
  applyBallsBatch: (balls: BallEvent[]) => void;
  upsertCommentary: (seq: number, text: string, status?: 'PENDING' | 'AI' | 'FALLBACK') => void;
  addChatMessage: (msg: ChatItem) => void;
  setChatMessages: (msgs: ChatItem[]) => void;
  setReactionCounts: (counts: Record<string, number>, emoji?: string) => void;
  hydrateOfflineCache: (matchId: string) => void;
}

export const useMatchStore = create<MatchState>((set, get) => ({
  connected: false,
  offlineMode: false,
  lastSeq: 0,
  balls: [],
  commentaryBySeq: {},
  chatMessages: [],
  reactionCounts: { '🏏': 0, '🔥': 0, '👏': 0, '😱': 0, '💯': 0 },
  lastReactionEvent: null,

  setConnected: (connected) => set({ connected }),
  setOfflineMode: (offlineMode) => set({ offlineMode }),

  applyBall: (ball) => {
    const state = get();
    if (ball.seq <= state.lastSeq && state.balls.some((b) => b.seq === ball.seq)) {
      return; // Client-side sequence deduplication
    }
    const nextBalls = [...state.balls.filter((b) => b.seq !== ball.seq), ball]
      .sort((a, b) => a.seq - b.seq)
      .slice(-120);
    const nextSeq = Math.max(state.lastSeq, ball.seq);

    if (typeof window !== 'undefined') {
      saveOfflineCache({
        matchId: ball.matchId,
        lastSeq: nextSeq,
        balls: nextBalls.slice(-40),
        updatedAt: new Date().toISOString(),
      }).catch(() => {});
    }

    set({ balls: nextBalls, lastSeq: nextSeq });
  },

  applyBallsBatch: (incoming) => {
    const state = get();
    const map = new Map<number, BallEvent>();
    for (const b of state.balls) map.set(b.seq, b);
    for (const b of incoming) map.set(b.seq, b);
    const merged = Array.from(map.values())
      .sort((a, b) => a.seq - b.seq)
      .slice(-120);
    const nextSeq = merged.length > 0 ? merged[merged.length - 1].seq : state.lastSeq;
    set({ balls: merged, lastSeq: nextSeq });
  },

  upsertCommentary: (seq, text, status = 'AI') =>
    set((state) => ({
      commentaryBySeq: {
        ...state.commentaryBySeq,
        [seq]: { seq, text, generation_status: status },
      },
    })),

  addChatMessage: (msg) =>
    set((state) => {
      if (state.chatMessages.some((m) => m.id === msg.id)) return state;
      return { chatMessages: [...state.chatMessages, msg].slice(-80) };
    }),

  setChatMessages: (msgs) => set({ chatMessages: msgs }),

  setReactionCounts: (counts, emoji) =>
    set({
      reactionCounts: counts,
      ...(emoji ? { lastReactionEvent: { emoji, ts: Date.now() } } : {}),
    }),

  hydrateOfflineCache: (matchId) => {
    if (typeof window === 'undefined') return;
    loadOfflineCache(matchId)
      .then((parsed) => {
        if (parsed && Array.isArray(parsed.balls) && parsed.balls.length > 0) {
          set({ balls: parsed.balls, lastSeq: parsed.lastSeq });
        }
      })
      .catch(() => {});
  },
}));
