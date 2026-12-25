'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, Play, Pause, Zap } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuthStore } from '@/stores/authStore';
import { apiFetch } from '@/services/api';

export default function AdminPage() {
  const { token, user } = useAuthStore();
  const queryClient = useQueryClient();
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const { data: health } = useQuery({
    queryKey: ['health'],
    queryFn: () => apiFetch<{ status: string; instanceId: string; timestamp: string }>('/health'),
    refetchInterval: 5000,
  });

  const { data: simStatus } = useQuery({
    queryKey: ['sim-status'],
    queryFn: () =>
      apiFetch<{ control: { paused: boolean; intervalMs: number } }>(
        '/matches/demo/simulator/status',
        { token },
      ),
    enabled: Boolean(token && user?.role === 'admin'),
    refetchInterval: 3000,
  });

  const { data: metrics } = useQuery({
    queryKey: ['admin-metrics'],
    queryFn: () =>
      apiFetch<{
        connectedClients: number;
        wsBroadcastLatencyMs: number;
        aiAvgResponseMs: number;
        blockedChatCount: number;
        failedJobsCount: number;
      }>('/matches/demo/admin/metrics', { token }),
    enabled: Boolean(token && user?.role === 'admin'),
    refetchInterval: 3000,
  });

  const simulateBall = useMutation({
    mutationFn: (outcome?: string) =>
      apiFetch('/matches/demo/simulate', {
        method: 'POST',
        token,
        body: JSON.stringify(outcome ? { outcome } : {}),
      }),
    onSuccess: () => setStatusMsg('Simulated delivery recorded & broadcast!'),
    onError: (err: Error) => setStatusMsg(err.message),
  });

  const setSpeed = useMutation({
    mutationFn: (intervalMs: number) =>
      apiFetch('/matches/demo/simulator/control', {
        method: 'POST',
        token,
        body: JSON.stringify({
          paused: simStatus?.control.paused ?? false,
          intervalMs,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sim-status'] });
      setStatusMsg('Simulator speed updated.');
    },
    onError: (err: Error) => setStatusMsg(err.message),
  });

  const togglePause = useMutation({
    mutationFn: (paused: boolean) =>
      apiFetch('/matches/demo/simulator/control', {
        method: 'POST',
        token,
        body: JSON.stringify({ paused, intervalMs: 2000 }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sim-status'] });
      setStatusMsg('Simulator state updated.');
    },
    onError: (err: Error) => setStatusMsg(err.message),
  });

  if (!user || user.role !== 'admin') {
    return (
      <AppShell>
        <div className="max-w-lg mx-auto rounded-2xl bg-navy-900 border border-slate-800 p-6 text-center text-sm text-slate-300">
          Admin access required. Please sign in with the seeded admin account.
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h1 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[var(--accent)]" /> Admin Simulator & System Status
            </h1>
            <span className="text-xs px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-semibold">
              API: {health?.status || 'checking'}
            </span>
          </div>

          <div className="text-xs text-[var(--text-muted)]">
            Instance: <span className="text-[var(--text-primary)] font-medium">{health?.instanceId || 'unknown'}</span> ·
            Simulator:{' '}
            <span className="text-[var(--accent)] font-semibold">
              {simStatus?.control.paused ? 'PAUSED' : 'RUNNING'}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => togglePause.mutate(!simStatus?.control.paused)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              {simStatus?.control.paused ? (
                <>
                  <Play className="w-4 h-4 text-[var(--accent)]" /> Resume Auto-Sim
                </>
              ) : (
                <>
                  <Pause className="w-4 h-4 text-[var(--warm-accent)]" /> Pause Auto-Sim
                </>
              )}
            </button>

            <button
              onClick={() => simulateBall.mutate(undefined)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] hover:opacity-90 text-xs font-bold text-[var(--accent-fg)]"
            >
              <Zap className="w-4 h-4" /> Step Random Ball
            </button>

            {(['FOUR', 'SIX', 'WICKET', 'WIDE'] as const).map((outcome) => (
              <button
                key={outcome}
                onClick={() => simulateBall.mutate(outcome)}
                className="px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                Force {outcome}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <span className="text-xs text-[var(--text-muted)] mr-1">Ball Speed:</span>
            {[
              { label: '2s (Fast)', ms: 2000 },
              { label: '3s (Standard)', ms: 3000 },
              { label: '5s (Relaxed)', ms: 5000 },
              { label: '10s (Slow)', ms: 10000 },
            ].map((opt) => (
              <button
                key={opt.ms}
                onClick={() => setSpeed.mutate(opt.ms)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                  simStatus?.control.intervalMs === opt.ms
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:border-[var(--accent)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {statusMsg && <p className="text-xs text-[var(--accent)]">{statusMsg}</p>}
        </div>

        {/* Real-Time System Monitoring */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 shadow-sm">
            <div className="text-[11px] text-[var(--text-muted)]">Connected WS Fans</div>
            <div className="text-2xl font-extrabold text-[var(--accent)] mt-1">
              {metrics?.connectedClients ?? 0}
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 shadow-sm">
            <div className="text-[11px] text-[var(--text-muted)]">WS Broadcast Latency</div>
            <div className="text-2xl font-extrabold text-[var(--text-primary)] mt-1">
              {metrics?.wsBroadcastLatencyMs ?? 0} ms
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 shadow-sm">
            <div className="text-[11px] text-[var(--text-muted)]">AI Avg Response</div>
            <div className="text-2xl font-extrabold text-[var(--text-primary)] mt-1">
              {metrics?.aiAvgResponseMs ?? 0} ms
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 shadow-sm">
            <div className="text-[11px] text-[var(--text-muted)]">Blocked Chat Msgs</div>
            <div className="text-2xl font-extrabold text-[var(--warm-accent)] mt-1">
              {metrics?.blockedChatCount ?? 0}
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 shadow-sm">
            <div className="text-[11px] text-[var(--text-muted)]">Failed Worker Jobs</div>
            <div className="text-2xl font-extrabold text-red-500 mt-1">
              {metrics?.failedJobsCount ?? 0}
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 shadow-sm">
            <div className="text-[11px] text-[var(--text-muted)]">Simulator Interval</div>
            <div className="text-2xl font-extrabold text-[var(--accent)] mt-1">
              {simStatus?.control.intervalMs ?? 2000} ms
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
