'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Send, Smile } from 'lucide-react';
import { apiFetch } from '@/services/api';
import { useAuthStore } from '@/stores/authStore';
import { useMatchStore } from '@/stores/matchStore';
import { ChatItem } from '@/types/cricket';
import Link from 'next/link';

const FLOAT_EMOJIS = ['🔥', '🏏', '👏', '😱', '💯'] as const;
const PICKER_EMOJIS = ['🔥', '🏏', '👏', '🎉', '💪', '🇮🇳', '🇦🇺', '💯', '❤️', '😂'];

interface FloatingEmoji {
  id: number;
  emoji: string;
  rightOffset: number;
}

export function ChatPanel({ matchId = 'demo' }: { matchId?: string }) {
  const { token, user } = useAuthStore();
  const {
    chatMessages,
    setChatMessages,
    addChatMessage,
    lastReactionEvent,
    setReactionCounts,
  } = useMatchStore();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [floating, setFloating] = useState<FloatingEmoji[]>([]);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  const { data } = useQuery({
    queryKey: ['chat', matchId],
    queryFn: () => apiFetch<{ messages: ChatItem[] }>(`/matches/${matchId}/chat`),
  });

  useEffect(() => {
    if (data?.messages) {
      setChatMessages(data.messages);
    }
  }, [data, setChatMessages]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length]);

  const spawnFloatingEmoji = (emoji: string) => {
    const id = Date.now() + Math.random();
    const rightOffset = 10 + Math.floor(Math.random() * 44);
    setFloating((prev) => [...prev.slice(-14), { id, emoji, rightOffset }]);
    setTimeout(() => {
      setFloating((prev) => prev.filter((item) => item.id !== id));
    }, 2100);
  };

  useEffect(() => {
    if (lastReactionEvent?.emoji) {
      spawnFloatingEmoji(lastReactionEvent.emoji);
    }
  }, [lastReactionEvent?.ts]);

  const reactMutation = useMutation({
    mutationFn: (emoji: string) =>
      apiFetch<{ counts: Record<string, number> }>(`/matches/${matchId}/reactions`, {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      }),
    onSuccess: (res, emoji) => {
      if (res?.counts) setReactionCounts(res.counts, emoji);
    },
  });

  const sendMutation = useMutation({
    mutationFn: (msgText: string) =>
      apiFetch<{ message: ChatItem }>(`/matches/${matchId}/chat`, {
        method: 'POST',
        token,
        body: JSON.stringify({ text: msgText }),
      }),
    onSuccess: (res) => {
      addChatMessage(res.message);
      setText('');
      setError(null);
      setShowPicker(false);
    },
    onError: (err: Error) => {
      setError(err.message);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    sendMutation.mutate(text.trim());
  };

  return (
    <div className="relative rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 flex flex-col h-[440px] shadow-sm overflow-hidden">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-[var(--text-primary)]">Live Fan Chat</h3>
        <span className="text-[11px] text-[var(--text-muted)]">Live Fans</span>
      </div>

      {/* Hotstar-style Floating Emojis Overlay */}
      <div className="pointer-events-none absolute inset-x-0 bottom-20 h-60 overflow-hidden z-20">
        {floating.map((item) => (
          <span
            key={item.id}
            style={{ right: `${item.rightOffset}px` }}
            className="absolute bottom-0 text-2xl select-none animate-hotstar-float"
          >
            {item.emoji}
          </span>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto space-y-2 pr-1">
        {chatMessages.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">Be the first fan to cheer!</p>
        ) : (
          chatMessages.map((msg) => (
            <div
              key={msg.id}
              className="bg-[var(--bg-elevated)] rounded-xl px-3 py-2 text-xs animate-chat-msg"
            >
              <span className="font-bold text-[var(--accent)]">{msg.userName}: </span>
              <span className="text-[var(--text-primary)]">{msg.text}</span>
            </div>
          ))
        )}
        <div ref={listEndRef} />
      </div>

      {/* Hotstar-style Quick Tap Reaction Strip */}
      <div className="mt-2 pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-1">
        <span className="text-[10px] font-semibold text-[var(--text-muted)]">Cheer live:</span>
        <div className="flex items-center gap-1">
          {FLOAT_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => {
                spawnFloatingEmoji(emoji);
                reactMutation.mutate(emoji);
              }}
              className="w-8 h-8 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent)] hover:scale-110 active:scale-95 transition flex items-center justify-center text-sm"
              title={`Send ${emoji} cheer`}
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-xs text-red-500 mt-1.5">{error}</p>}

      {!user ? (
        <Link
          href="/login"
          className="mt-2.5 block w-full text-center py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-bold"
        >
          Sign in to chat
        </Link>
      ) : (
        <div className="relative mt-2.5">
          {showPicker && (
            <div className="absolute bottom-full left-0 mb-2 p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-lg flex flex-wrap gap-1.5 z-30">
              {PICKER_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    setText((prev) => `${prev}${em}`);
                    setShowPicker(false);
                  }}
                  className="w-7 h-7 rounded-lg hover:bg-[var(--bg-elevated)] flex items-center justify-center text-base"
                >
                  {em}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex gap-2 items-center">
            <div className="flex-1 flex items-center rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] focus-within:border-[var(--accent)] px-3 py-1.5">
              <button
                type="button"
                onClick={() => setShowPicker((v) => !v)}
                className="text-[var(--text-muted)] hover:text-[var(--accent)] mr-2 transition"
                title="Insert emoji"
              >
                <Smile className="w-4 h-4" />
              </button>
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Cheer for your team..."
                maxLength={300}
                className="flex-1 bg-transparent text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={sendMutation.isPending}
              className="w-9 h-9 rounded-full bg-[var(--accent)] hover:opacity-90 text-[var(--accent-fg)] flex items-center justify-center disabled:opacity-50 shrink-0 transition"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
