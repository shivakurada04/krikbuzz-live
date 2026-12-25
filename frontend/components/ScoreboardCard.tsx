'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { WifiOff } from 'lucide-react';
import { apiFetch } from '@/services/api';
import { useMatchStore } from '@/stores/matchStore';
import { WicketAlertButton } from './WicketAlertButton';

interface MatchDetailResponse {
  match: { id: string; title: string; format: string; status: string; toss_text: string };
  innings: Array<{
    innings_number: number;
    runs: number;
    wickets: number;
    overs: string;
    runRate: number;
    requiredRunRate: number | null;
    winProbability?: { battingTeamPct: number; bowlingTeamPct: number; isEstimate: true };
    target_runs: number | null;
    status: string;
    battingTeam?: { name: string; short_name: string; logo: string };
  }>;
  activePlayers: {
    striker?: { name: string } | null;
    nonStriker?: { name: string } | null;
    bowler?: { name: string } | null;
  };
}

export function ScoreboardCard({ matchId = 'demo' }: { matchId?: string }) {
  const { connected, offlineMode, balls, lastSeq } = useMatchStore();
  const lastCelebratedSeqRef = useRef<number>(0);
  const [celebration, setCelebration] = useState<{
    seq: number;
    kind: 'CENTURY' | 'FIFTY' | 'WICKET' | 'SIX' | 'FOUR';
    hero: string;
    title: string;
    subtitle: string;
  } | null>(null);

  const { data } = useQuery({
    queryKey: ['match', matchId],
    queryFn: () => apiFetch<MatchDetailResponse>(`/matches/${matchId}`),
    refetchInterval: connected ? 4000 : 3000,
    placeholderData: keepPreviousData,
  });

  const latestBall = balls[balls.length - 1];

  useEffect(() => {
    if (!latestBall || latestBall.seq <= lastCelebratedSeqRef.current) return;
    lastCelebratedSeqRef.current = latestBall.seq;

    let next: typeof celebration = null;
    if (latestBall.milestone === 'CENTURY') {
      next = {
        seq: latestBall.seq,
        kind: 'CENTURY',
        hero: '100*',
        title: `CENTURY · ${latestBall.batsman}`,
        subtitle: `${latestBall.batterRuns ?? 100}* — Magnificent hundred!`,
      };
    } else if (latestBall.milestone === 'FIFTY') {
      next = {
        seq: latestBall.seq,
        kind: 'FIFTY',
        hero: '50*',
        title: `HALF-CENTURY · ${latestBall.batsman}`,
        subtitle: `${latestBall.batterRuns ?? 50}* — Crisp fifty!`,
      };
    } else if (latestBall.isWicket) {
      next = {
        seq: latestBall.seq,
        kind: 'WICKET',
        hero: 'OUT!',
        title: `WICKET! ${latestBall.batsman}`,
        subtitle: `Dismissed (${latestBall.wicketType.toLowerCase().replace('_', ' ')}) by ${latestBall.bowler}`,
      };
    } else if (latestBall.runs === 6) {
      next = {
        seq: latestBall.seq,
        kind: 'SIX',
        hero: '6',
        title: 'MAXIMUM · SIX RUNS!',
        subtitle: `${latestBall.batsman} launches ${latestBall.bowler} over the ropes`,
      };
    } else if (latestBall.runs === 4) {
      next = {
        seq: latestBall.seq,
        kind: 'FOUR',
        hero: '4',
        title: 'BOUNDARY · FOUR RUNS!',
        subtitle: `${latestBall.batsman} dispatches ${latestBall.bowler} to the fence`,
      };
    }

    if (!next) return;
    setCelebration(next);
    const timer = setTimeout(() => setCelebration(null), 2400);
    return () => clearTimeout(timer);
  }, [latestBall]);
  const liveInnings =
    data?.innings.find((i) => i.status === 'LIVE') || data?.innings[data.innings.length - 1];
  const otherInnings = data?.innings.find((i) => i.innings_number !== liveInnings?.innings_number);

  const displayRuns = latestBall?.score.runs ?? liveInnings?.runs ?? 0;
  const displayWickets = latestBall?.score.wickets ?? liveInnings?.wickets ?? 0;
  const displayOvers = latestBall?.score.overs ?? liveInnings?.overs ?? '0.0';
  const displayRR = latestBall?.score.runRate ?? liveInnings?.runRate ?? 0;

  const recentBalls = balls.slice(-6);

  return (
    <div className="relative rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
            <span className={`w-2 h-2 rounded-full ${connected ? 'bg-[var(--accent)] animate-pulse' : 'bg-amber-500'}`} />
            LIVE
          </span>
          <span className="text-xs text-[var(--text-muted)]">
            {data?.match.title || 'Loading match...'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <WicketAlertButton matchId={matchId} />
          {offlineMode && (
            <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30">
              <WifiOff className="w-3 h-3" /> Offline
            </span>
          )}
        </div>
      </div>

      {/* Floating Minimal Celebration Badges (no backdrop, auto-disappears) */}
      {celebration && (
        <div
          key={celebration.seq}
          className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
        >
          {[12, 26, 42, 58, 74, 88].map((leftPct, idx) => {
            const chipText =
              celebration.kind === 'WICKET'
                ? 'W'
                : celebration.kind === 'SIX'
                  ? '+6'
                  : celebration.kind === 'CENTURY'
                    ? '100*'
                    : celebration.kind === 'FIFTY'
                      ? '50*'
                      : '+4';
            const chipStyle =
              celebration.kind === 'WICKET'
                ? 'bg-red-600 text-white border-red-300'
                : celebration.kind === 'SIX' || celebration.kind === 'CENTURY' || celebration.kind === 'FIFTY'
                  ? 'bg-amber-500 text-slate-950 border-amber-200'
                  : 'bg-emerald-600 text-white border-emerald-300';
            return (
              <span
                key={leftPct}
                style={{
                  left: `${leftPct}%`,
                  bottom: `${6 + (idx % 3) * 7}%`,
                  animationDelay: `${idx * 100}ms`,
                }}
                className={`absolute w-10 h-10 rounded-full border shadow-md flex items-center justify-center text-xs font-black tracking-tight animate-hotstar-float select-none ${chipStyle}`}
              >
                {chipText}
              </span>
            );
          })}

          <div
            className={`absolute left-1/2 -translate-x-1/2 bottom-20 px-4 py-2 rounded-full border shadow-lg text-xs md:text-sm font-extrabold tracking-wide uppercase animate-hotstar-float whitespace-nowrap ${
              celebration.kind === 'WICKET'
                ? 'bg-red-600 border-red-300 text-white'
                : celebration.kind === 'SIX' || celebration.kind === 'CENTURY' || celebration.kind === 'FIFTY'
                  ? 'bg-amber-500 border-amber-200 text-slate-950'
                  : 'bg-emerald-600 border-emerald-300 text-white'
            }`}
          >
            {celebration.hero} · {celebration.title}
          </div>
        </div>
      )}

      {/* Batting Team */}
      <div className="flex items-baseline justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xl">{liveInnings?.battingTeam?.logo || '🏏'}</span>
          <span className="text-lg font-bold text-[var(--text-primary)]">
            {liveInnings?.battingTeam?.name || '—'}
          </span>
        </div>
        <div className="text-right">
          <span className="text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">
            {displayRuns}/{displayWickets}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-[var(--text-muted)] mt-1">
        <span>{displayOvers} / 20 overs</span>
        <span className="font-medium">
          CRR <span className="text-[var(--text-primary)] font-semibold">{displayRR.toFixed(2)}</span>
          {liveInnings?.target_runs ? ` · Target ${liveInnings.target_runs}` : ''}
        </span>
      </div>

      {/* Bowling / Chasing Team */}
      <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-sm">
        <div className="flex items-center gap-2 text-[var(--text-primary)]">
          <span>{otherInnings?.battingTeam?.logo || '🏏'}</span>
          <span className="font-medium">{otherInnings?.battingTeam?.name || '—'}</span>
        </div>
        <span className="text-xs text-[var(--text-muted)]">
          {otherInnings ? `${otherInnings.runs}/${otherInnings.wickets} (${otherInnings.overs})` : 'Yet to bat'}
        </span>
      </div>

      <p className="text-[11px] text-[var(--text-muted)] mt-2">
        {data?.match.toss_text || ''}
      </p>

      {/* Active Players */}
      {data?.activePlayers && (
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs bg-[var(--bg-elevated)] rounded-xl p-2.5 border border-[var(--border-subtle)]">
          <div>
            <span className="text-[var(--text-muted)]">Striker: </span>
            <span className="text-[var(--text-primary)] font-medium">
              {latestBall?.batsman || data.activePlayers.striker?.name || 'Batter'}*
            </span>
          </div>
          <div className="text-right">
            <span className="text-[var(--text-muted)]">Bowler: </span>
            <span className="text-[var(--text-primary)] font-medium">
              {latestBall?.bowler || data.activePlayers.bowler?.name || 'Bowler'}
            </span>
          </div>
        </div>
      )}

      {/* Live Win Probability (Estimate) */}
      {liveInnings?.winProbability && (
        <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[var(--text-muted)]">
              Win Probability <span className="opacity-70">(Estimate)</span>
            </span>
            <span className="font-semibold text-[var(--accent)]">
              {liveInnings.battingTeam?.short_name || 'BAT'} {liveInnings.winProbability.battingTeamPct}% ·{' '}
              {otherInnings?.battingTeam?.short_name || 'BOWL'} {liveInnings.winProbability.bowlingTeamPct}%
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden flex">
            <div
              className="h-full bg-[var(--accent)] transition-all duration-500"
              style={{ width: `${liveInnings.winProbability.battingTeamPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Recent Balls */}
      <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1">
        {recentBalls.length === 0 ? (
          <span className="text-xs text-[var(--text-muted)]">Waiting for next delivery...</span>
        ) : (
          recentBalls.map((b) => {
            const label = b.isWicket
              ? 'W'
              : b.extraType === 'WIDE'
                ? 'Wd'
                : b.extraType === 'NO_BALL'
                  ? 'Nb'
                  : String(b.runs);
            const badgeClass = b.isWicket
              ? 'bg-red-600 text-white'
              : b.runs === 6
                ? 'bg-[var(--warm-accent)] text-white'
                : b.runs === 4
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]';

            return (
              <span
                key={b.seq}
                className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-xs font-bold ${badgeClass}`}
                title={`Over ${b.over - 1}.${b.delivery}`}
              >
                {label}
              </span>
            );
          })
        )}
      </div>
    </div>
  );
}
