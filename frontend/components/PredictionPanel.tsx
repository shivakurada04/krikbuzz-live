'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/services/api';
import { useAuthStore } from '@/stores/authStore';
import Link from 'next/link';

interface UpcomingResponse {
  inningsId: number | null;
  currentOver: number;
  upcomingOver: {
    overNumber: number;
    status: string;
    buckets: Array<'0-5' | '6-10' | '11+'>;
  } | null;
}

interface PredictionItem {
  id: number;
  over_number: number;
  bucket: string;
  points: number;
  status: string;
}

export function PredictionPanel({ matchId = 'demo' }: { matchId?: string }) {
  const { token, user } = useAuthStore();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: upcoming } = useQuery({
    queryKey: ['upcoming-prediction', matchId],
    queryFn: () => apiFetch<UpcomingResponse>(`/matches/${matchId}/predictions/upcoming`),
    refetchInterval: 4000,
  });

  const { data: myPredictions } = useQuery({
    queryKey: ['my-predictions', matchId],
    queryFn: () =>
      apiFetch<{ predictions: PredictionItem[] }>(`/matches/${matchId}/predictions/me`, { token }),
    enabled: Boolean(token),
    refetchInterval: 5000,
  });

  const mutation = useMutation({
    mutationFn: (bucket: '0-5' | '6-10' | '11+') =>
      apiFetch(`/matches/${matchId}/predictions`, {
        method: 'POST',
        token,
        body: JSON.stringify({
          overNumber: upcoming?.upcomingOver?.overNumber,
          bucket,
        }),
      }),
    onSuccess: () => {
      setFeedback('Prediction locked in!');
      queryClient.invalidateQueries({ queryKey: ['my-predictions', matchId] });
    },
    onError: (err: Error) => {
      setFeedback(err.message);
    },
  });

  const overNum = upcoming?.upcomingOver?.overNumber;
  const overStatus = upcoming?.upcomingOver?.status;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-bold text-[var(--text-primary)]">Predict the next over</h3>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
            {overStatus || 'Upcoming'}
          </span>
        </div>

        <p className="text-xs text-[var(--text-muted)] mb-3">
          {overNum
            ? `How many runs will be scored in over ${overNum}? (+10 exact, +3 adjacent)`
            : 'Waiting for next open over...'}
        </p>

        {!user ? (
          <Link
            href="/login"
            className="block w-full text-center py-2.5 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-fg)] text-xs font-bold transition"
          >
            Sign in to submit predictions
          </Link>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {(['0-5', '6-10', '11+'] as const).map((bucket) => (
              <button
                key={bucket}
                disabled={mutation.isPending || overStatus !== 'OPEN'}
                onClick={() => mutation.mutate(bucket)}
                className="py-3 px-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--accent-soft)] border border-[var(--border-subtle)] hover:border-[var(--accent)] text-center transition disabled:opacity-50"
              >
                <div className="text-sm font-bold text-[var(--text-primary)]">{bucket}</div>
                <div className="text-[10px] text-[var(--text-muted)]">Runs</div>
              </button>
            ))}
          </div>
        )}

        {feedback && <p className="text-xs text-[var(--accent)] mt-2">{feedback}</p>}
      </div>

      {user && (
        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 shadow-sm">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-3">
            Your Prediction History
          </h4>
          {!myPredictions?.predictions.length ? (
            <p className="text-xs text-[var(--text-muted)]">No predictions submitted yet.</p>
          ) : (
            <div className="space-y-2">
              {myPredictions.predictions.slice(0, 8).map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between text-xs bg-[var(--bg-elevated)] px-3 py-2 rounded-lg"
                >
                  <span className="text-[var(--text-muted)]">
                    Over {p.over_number} · <strong className="text-[var(--text-primary)]">{p.bucket}</strong>
                  </span>
                  <span
                    className={`font-bold ${
                      p.status === 'SCORED'
                        ? p.points > 0
                          ? 'text-[var(--accent)]'
                          : 'text-[var(--text-muted)]'
                        : 'text-amber-500'
                    }`}
                  >
                    {p.status === 'SCORED' ? `+${p.points} pts` : p.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
