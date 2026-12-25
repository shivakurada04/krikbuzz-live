'use client';

import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Mic, Send, Sparkles } from 'lucide-react';
import { apiFetch } from '@/services/api';
import { useAuthStore } from '@/stores/authStore';
import Link from 'next/link';

const SUGGESTED_QUESTIONS = [
  'Who is the top scorer?',
  'Who is the best bowler?',
  'Who took the last wicket?',
  'How many runs are required?',
  'What happened in the last over?',
];

export function AskMatchPanel({ matchId = 'demo' }: { matchId?: string }) {
  const { token, user } = useAuthStore();
  const [question, setQuestion] = useState('');
  const [listening, setListening] = useState(false);
  const [qaResult, setQaResult] = useState<{
    answer: string;
    seq: number;
    sources: string[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (q: string) =>
      apiFetch<{ answer: string; seq: number; sources: string[] }>(`/matches/${matchId}/ask`, {
        method: 'POST',
        token,
        body: JSON.stringify({ question: q }),
      }),
    onSuccess: (data) => {
      setQaResult(data);
      setError(null);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const utter = new SpeechSynthesisUtterance(data.answer);
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utter);
      }
    },
    onError: (err: Error) => {
      setError(err.message);
    },
  });

  const startVoice = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        start: () => void;
      };
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setError('Voice recognition not supported in this browser.');
      return;
    }
    const recognition = new Rec();
    recognition.lang = 'en-US';
    setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setQuestion(transcript);
      mutation.mutate(transcript);
    };
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  return (
    <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3 shadow-sm">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-[var(--accent)]" /> Ask the Match
        </h3>
        <span className="text-[11px] text-[var(--accent)] font-medium">Match AI</span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            disabled={!user || mutation.isPending}
            onClick={() => {
              setQuestion(q);
              mutation.mutate(q);
            }}
            className="text-[11px] px-2.5 py-1 rounded-full bg-[var(--bg-elevated)] hover:border-[var(--accent)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {!user ? (
        <Link
          href="/login"
          className="block w-full text-center py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-bold"
        >
          Sign in to ask match AI
        </Link>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (question.trim()) mutation.mutate(question.trim());
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Who is the top scorer?"
            className="flex-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
          />
          <button
            type="button"
            onClick={startVoice}
            title="Voice Ask"
            className={`px-3 py-2 rounded-xl border ${
              listening
                ? 'bg-red-500/15 border-red-500 text-red-500'
                : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Mic className="w-4 h-4" />
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="px-3.5 py-2 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-fg)] disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      )}

      {error && <p className="text-xs text-red-500">{error}</p>}

      {qaResult && (
        <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 text-xs space-y-1.5">
          <p className="text-[var(--text-primary)] leading-relaxed">{qaResult.answer}</p>
        </div>
      )}
    </div>
  );
}
