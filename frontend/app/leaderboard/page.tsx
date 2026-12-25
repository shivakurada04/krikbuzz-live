'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Trophy } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/services/api';
import { LeaderboardEntry } from '@/types/cricket';

export default function LeaderboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['leaderboard', 'demo'],
    queryFn: () => apiFetch<{ leaderboard: LeaderboardEntry[] }>('/matches/demo/leaderboard'),
    refetchInterval: 5000,
  });

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
        <div className="flex items-center justify-between">
          <h1 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[var(--accent)]" /> Match Leaderboard
          </h1>
          <span className="text-xs text-[var(--text-muted)]">Live Rankings</span>
        </div>

        {isLoading ? (
          <p className="text-xs text-[var(--text-muted)]">Loading rankings...</p>
        ) : !data?.leaderboard.length ? (
          <p className="text-xs text-[var(--text-muted)]">
            No scored predictions yet. Submit an over prediction to enter the leaderboard!
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                <tr>
                  <th className="py-2">Rank</th>
                  <th className="py-2">Fan</th>
                  <th className="py-2 text-right">Streak</th>
                  <th className="py-2 text-right">Correct</th>
                  <th className="py-2 text-right">Accuracy</th>
                  <th className="py-2 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {data.leaderboard.map((row) => (
                  <tr key={row.userId}>
                    <td className="py-2.5 font-bold text-[var(--text-primary)]">
                      {row.rank === 1 ? '🥇 1' : row.rank === 2 ? '🥈 2' : row.rank === 3 ? '🥉 3' : row.rank}
                    </td>
                    <td className="py-2.5 font-medium text-[var(--text-primary)]">
                      <div>{row.name}</div>
                      {row.achievements && row.achievements.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {row.achievements.map((badge) => (
                            <span
                              key={badge}
                              className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/30"
                            >
                              {badge}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 text-right text-[var(--warm-accent)] font-semibold">
                      {row.currentStreak ? `🔥 ${row.currentStreak}` : '-'}
                    </td>
                    <td className="py-2.5 text-right text-[var(--text-muted)]">
                      {row.correctPredictions}/{row.totalPredictions}
                    </td>
                    <td className="py-2.5 text-right text-[var(--text-muted)]">{row.accuracy}%</td>
                    <td className="py-2.5 text-right font-extrabold text-[var(--accent)]">
                      {row.totalPoints}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
