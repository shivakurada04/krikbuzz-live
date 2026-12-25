'use client';

import React from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { apiFetch } from '@/services/api';

interface ChartPoint {
  over: number;
  runs: number;
  wickets: number;
  cumulativeRuns: number;
}

interface ChartsResponse {
  series: Array<{
    inningsNumber: number;
    team: string;
    points: ChartPoint[];
  }>;
}

export function MatchChartsPanel({ matchId = 'demo' }: { matchId?: string }) {
  const { data } = useQuery({
    queryKey: ['charts', matchId],
    queryFn: () => apiFetch<ChartsResponse>(`/matches/${matchId}/charts`),
    refetchInterval: 6000,
    placeholderData: keepPreviousData,
  });

  const series = data?.series || [];
  const inn1 = series[0]?.points || [];
  const inn2 = series[1]?.points || [];
  const maxCum = Math.max(
    40,
    ...inn1.map((p) => p.cumulativeRuns),
    ...inn2.map((p) => p.cumulativeRuns),
  );
  const maxOverRuns = Math.max(12, ...inn1.map((p) => p.runs), ...inn2.map((p) => p.runs));

  const toPolyline = (pts: ChartPoint[]) =>
    pts
      .map((p) => {
        const x = (p.over / 20) * 300;
        const y = 110 - (p.cumulativeRuns / maxCum) * 95;
        return `${x},${y}`;
      })
      .join(' ');

  const activeManhattan = inn2.length > 0 ? inn2 : inn1;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* Worm Chart */}
      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-2 shadow-sm">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
            Worm Chart (Cumulative Runs)
          </h3>
          <div className="flex items-center gap-3 text-[10px]">
            <span className="text-[var(--accent)] font-semibold">● {series[0]?.team || 'Inn 1'}</span>
            {series[1] && <span className="text-[var(--warm-accent)] font-semibold">● {series[1].team}</span>}
          </div>
        </div>
        <svg viewBox="0 0 310 120" className="w-full h-32 overflow-visible">
          <line x1="0" y1="110" x2="300" y2="110" stroke="currentColor" strokeOpacity="0.15" />
          <line x1="0" y1="60" x2="300" y2="60" stroke="currentColor" strokeOpacity="0.08" strokeDasharray="3 3" />
          {inn1.length > 0 && (
            <polyline
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2.5"
              points={toPolyline(inn1)}
            />
          )}
          {inn2.length > 0 && (
            <polyline
              fill="none"
              stroke="var(--warm-accent)"
              strokeWidth="2.5"
              strokeDasharray="4 2"
              points={toPolyline(inn2)}
            />
          )}
        </svg>
      </div>

      {/* Manhattan Chart */}
      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-2 shadow-sm">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
            Manhattan Chart (Runs / Over)
          </h3>
          <span className="text-[10px] text-red-500 font-semibold">● Wicket</span>
        </div>
        <div className="h-32 flex items-end gap-1.5 pt-4">
          {activeManhattan.length === 0 ? (
            <span className="text-xs text-[var(--text-muted)]">Waiting for over data...</span>
          ) : (
            activeManhattan.map((ov) => {
              const heightPct = Math.max(8, Math.round((ov.runs / maxOverRuns) * 100));
              return (
                <div key={ov.over} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                  {ov.wickets > 0 && (
                    <span className="w-2 h-2 rounded-full bg-red-500" title={`${ov.wickets} wicket(s)`} />
                  )}
                  <div
                    className="w-full rounded-t bg-[var(--accent)] opacity-85 hover:opacity-100 transition-all"
                    style={{ height: `${heightPct}%` }}
                    title={`Over ${ov.over}: ${ov.runs} runs`}
                  />
                  <span className="text-[9px] text-[var(--text-muted)]">{ov.over}</span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
