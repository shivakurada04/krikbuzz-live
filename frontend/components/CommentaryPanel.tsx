'use client';

import React, { useEffect, useState } from 'react';
import { useQuery, useMutation, keepPreviousData } from '@tanstack/react-query';
import { Volume2, VolumeX } from 'lucide-react';
import { apiFetch } from '@/services/api';
import { useMatchStore } from '@/stores/matchStore';
import { CommentaryItem } from '@/types/cricket';

const EMOJIS = ['🏏', '🔥', '👏', '😱', '💯'] as const;

export function CommentaryPanel({ matchId = 'demo' }: { matchId?: string }) {
  const { commentaryBySeq, reactionCounts, setReactionCounts } = useMatchStore();
  const [lang, setLang] = useState<'en' | 'hi' | 'te'>('en');
  const [audioEnabled, setAudioEnabled] = useState(false);

  const { data: reactionsData } = useQuery({
    queryKey: ['reactions', matchId],
    queryFn: () => apiFetch<{ counts: Record<string, number> }>(`/matches/${matchId}/reactions`),
  });

  useEffect(() => {
    if (reactionsData?.counts) {
      setReactionCounts(reactionsData.counts);
    }
  }, [reactionsData, setReactionCounts]);

  const { data } = useQuery({
    queryKey: ['commentary', matchId, lang],
    queryFn: () =>
      apiFetch<{ commentary: CommentaryItem[] }>(`/matches/${matchId}/commentary?lang=${lang}`),
    refetchInterval: 5000,
    placeholderData: keepPreviousData,
  });

  const reactMutation = useMutation({
    mutationFn: (emoji: string) =>
      apiFetch<{ counts: Record<string, number> }>(`/matches/${matchId}/reactions`, {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      }),
    onSuccess: (res) => {
      if (res?.counts) setReactionCounts(res.counts);
    },
  });

  const merged = new Map<number, CommentaryItem>();
  for (const item of data?.commentary || []) {
    merged.set(item.seq, item);
  }
  if (lang === 'en') {
    for (const [seqStr, item] of Object.entries(commentaryBySeq)) {
      merged.set(Number(seqStr), item);
    }
  }

  const list = Array.from(merged.values()).sort((a, b) => b.seq - a.seq);

  useEffect(() => {
    if (!audioEnabled || list.length === 0) return;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const latest = list[0];
      const utter = new SpeechSynthesisUtterance(latest.text);
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    }
  }, [list[0]?.seq, audioEnabled]);

  return (
    <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[var(--text-primary)]">AI Commentary</h3>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-0.5 text-[10px] font-bold">
            {(['en', 'hi', 'te'] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`px-2 py-0.5 rounded ${
                  lang === l ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'text-[var(--text-muted)]'
                }`}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setAudioEnabled((v) => !v)}
            className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-lg border ${
              audioEnabled
                ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-muted)]'
            }`}
            title="Toggle ball-by-ball audio commentary"
          >
            {audioEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            Audio
          </button>
        </div>
      </div>

      {/* Emoji Reactions */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {EMOJIS.map((emoji) => (
          <button
            key={emoji}
            onClick={() => reactMutation.mutate(emoji)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent)] text-xs transition"
          >
            <span>{emoji}</span>
            <span className="text-[10px] text-[var(--text-muted)]">{reactionCounts[emoji] || 0}</span>
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">Commentary will appear as balls are bowled.</p>
      ) : (
        <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
          {list.map((c) => (
            <div key={c.seq} className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl p-3 text-xs">
              <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)] mb-1">
                <span>Ball #{c.seq}</span>
                <span className={c.generation_status === 'AI' ? 'text-[var(--accent)] font-semibold' : ''}>
                  {c.generation_status === 'AI' ? 'AI Enhanced' : 'Live'}
                </span>
              </div>
              <p className="text-[var(--text-primary)] leading-relaxed">{c.text}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
