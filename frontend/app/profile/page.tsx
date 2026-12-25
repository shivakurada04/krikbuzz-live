'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { useAuthStore } from '@/stores/authStore';
import { apiFetch } from '@/services/api';

interface MeResponse {
  user: { id: number; name: string; email: string; role: string };
  stats: {
    totalPoints: number;
    correctPredictions: number;
    totalPredictions: number;
  };
  recentPredictions: Array<{
    id: number;
    over_number: number;
    bucket: string;
    points: number;
    status: string;
  }>;
}

export default function ProfilePage() {
  const { token, user, logout } = useAuthStore();

  const { data } = useQuery({
    queryKey: ['me'],
    queryFn: () => apiFetch<MeResponse>('/users/me', { token }),
    enabled: Boolean(token),
  });

  return (
    <AppShell>
      <div className="max-w-xl mx-auto rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-5 shadow-sm">
        {!user ? (
          <div className="text-center space-y-3 py-6">
            <p className="text-sm text-[var(--text-muted)]">Sign in to view your stats and predictions.</p>
            <Link
              href="/login"
              className="inline-block px-5 py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-bold"
            >
              Sign In / Sign Up
            </Link>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-lg font-bold text-[var(--text-primary)]">{user.name}</h1>
                <p className="text-xs text-[var(--text-muted)]">
                  {user.email} · Role: <span className="text-[var(--accent)] uppercase font-semibold">{user.role}</span>
                </p>
              </div>
              <button
                onClick={logout}
                className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                Logout
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-[var(--bg-elevated)] p-3 border border-[var(--border-subtle)]">
                <div className="text-lg font-extrabold text-[var(--accent)]">
                  {data?.stats.totalPoints ?? 0}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">Total Points</div>
              </div>
              <div className="rounded-xl bg-[var(--bg-elevated)] p-3 border border-[var(--border-subtle)]">
                <div className="text-lg font-extrabold text-[var(--accent)]">
                  {data?.stats.correctPredictions ?? 0}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">Exact Hits</div>
              </div>
              <div className="rounded-xl bg-[var(--bg-elevated)] p-3 border border-[var(--border-subtle)]">
                <div className="text-lg font-extrabold text-[var(--text-primary)]">
                  {data?.stats.totalPredictions ?? 0}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">Predictions</div>
              </div>
            </div>

            {user.role === 'admin' && (
              <Link
                href="/admin"
                className="block w-full text-center py-2.5 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/40 text-[var(--accent)] text-xs font-bold"
              >
                Open Admin Simulator Dashboard
              </Link>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
