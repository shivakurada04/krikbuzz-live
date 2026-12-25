'use client';

import React from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { apiFetch } from '@/services/api';

interface ScorecardResponse {
  innings: Array<{
    inningsId: number;
    inningsNumber: number;
    status: string;
    battingTeam: { name: string; logo: string };
    totalRuns: number;
    wickets: number;
    overs: string;
    extras: number;
    runRate: number;
    batting: Array<{
      playerId: number;
      name: string;
      runs: number;
      balls: number;
      fours: number;
      sixes: number;
      strikeRate: number;
      isOut: boolean;
      dismissalText: string;
    }>;
    bowling: Array<{
      playerId: number;
      name: string;
      overs: string;
      runs: number;
      wickets: number;
      economy: number;
    }>;
    fallOfWickets: Array<{
      wicketNumber: number;
      score: string;
      overs: string;
      batter: string;
    }>;
  }>;
}

export function ScorecardPanel({ matchId = 'demo' }: { matchId?: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['scorecard', matchId],
    queryFn: () => apiFetch<ScorecardResponse>(`/matches/${matchId}/scorecard`),
    refetchInterval: 5000,
    placeholderData: keepPreviousData,
  });

  const { data: summaryData } = useQuery({
    queryKey: ['summary', matchId],
    queryFn: () =>
      apiFetch<{
        summaries: Array<{ inningsNumber: number; aiSummary: string[] | null }>;
      }>(`/matches/${matchId}/summary`),
    refetchInterval: 10000,
    placeholderData: keepPreviousData,
  });

  if (isLoading) {
    return <div className="text-xs text-slate-400 p-4">Loading scorecard...</div>;
  }

  return (
    <div className="space-y-4">
      {data?.innings.map((inn) => (
        <div
          key={inn.inningsId}
          className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-4 shadow-sm"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
            <div className="font-bold text-sm text-[var(--text-primary)]">
              {inn.battingTeam?.logo} {inn.battingTeam?.name} — Innings {inn.inningsNumber}
            </div>
            <div className="text-sm font-extrabold text-[var(--accent)]">
              {inn.totalRuns}/{inn.wickets} ({inn.overs} ov)
            </div>
          </div>

          {/* Batting Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                <tr>
                  <th className="py-1.5">Batter</th>
                  <th className="py-1.5 text-right">R</th>
                  <th className="py-1.5 text-right">B</th>
                  <th className="py-1.5 text-right">4s</th>
                  <th className="py-1.5 text-right">6s</th>
                  <th className="py-1.5 text-right">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {inn.batting.map((b) => (
                  <tr key={b.playerId}>
                    <td className="py-2">
                      <div className="font-medium text-[var(--text-primary)]">{b.name}</div>
                      <div className="text-[10px] text-[var(--text-muted)]">{b.dismissalText}</div>
                    </td>
                    <td className="py-2 text-right font-bold text-[var(--text-primary)]">{b.runs}</td>
                    <td className="py-2 text-right text-[var(--text-muted)]">{b.balls}</td>
                    <td className="py-2 text-right text-[var(--text-muted)]">{b.fours}</td>
                    <td className="py-2 text-right text-[var(--text-muted)]">{b.sixes}</td>
                    <td className="py-2 text-right text-[var(--text-muted)]">{b.strikeRate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="text-xs text-[var(--text-muted)] flex justify-between bg-[var(--bg-elevated)] px-3 py-2 rounded-lg">
            <span>Extras: {inn.extras}</span>
            <span>Run Rate: {inn.runRate.toFixed(2)}</span>
          </div>

          {/* Bowling Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                <tr>
                  <th className="py-1.5">Bowler</th>
                  <th className="py-1.5 text-right">O</th>
                  <th className="py-1.5 text-right">R</th>
                  <th className="py-1.5 text-right">W</th>
                  <th className="py-1.5 text-right">Econ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {inn.bowling.map((bw) => (
                  <tr key={bw.playerId}>
                    <td className="py-2 font-medium text-[var(--text-primary)]">{bw.name}</td>
                    <td className="py-2 text-right text-[var(--text-muted)]">{bw.overs}</td>
                    <td className="py-2 text-right text-[var(--text-muted)]">{bw.runs}</td>
                    <td className="py-2 text-right font-bold text-[var(--accent)]">{bw.wickets}</td>
                    <td className="py-2 text-right text-[var(--text-muted)]">{bw.economy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Fall of Wickets */}
          {inn.fallOfWickets.length > 0 && (
            <div className="text-[11px] text-[var(--text-muted)]">
              <strong className="text-[var(--text-primary)]">Fall of Wickets: </strong>
              {inn.fallOfWickets
                .map((f) => `${f.score} (${f.batter}, ${f.overs})`)
                .join(' · ')}
            </div>
          )}

          {/* AI Innings Summary */}
          {(() => {
            const sum = summaryData?.summaries.find(
              (s) => s.inningsNumber === inn.inningsNumber,
            )?.aiSummary;
            if (!sum || sum.length === 0) return null;
            return (
              <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--accent)]/30 p-3 space-y-1">
                <div className="text-[11px] font-bold text-[var(--accent)]">AI Innings Highlights</div>
                <ul className="list-disc list-inside text-xs text-[var(--text-primary)] space-y-0.5">
                  {sum.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>
            );
          })()}
        </div>
      ))}
    </div>
  );
}
