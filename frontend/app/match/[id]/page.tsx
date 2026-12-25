'use client';

import React, { useState } from 'react';
import { useParams } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { useMatchSocket } from '@/hooks/useMatchSocket';
import { ScoreboardCard } from '@/components/ScoreboardCard';
import { CommentaryPanel } from '@/components/CommentaryPanel';
import { PredictionPanel } from '@/components/PredictionPanel';
import { ChatPanel } from '@/components/ChatPanel';
import { AskMatchPanel } from '@/components/AskMatchPanel';
import { ScorecardPanel } from '@/components/ScorecardPanel';
import { MatchChartsPanel } from '@/components/MatchChartsPanel';

type TabKey = 'live' | 'scorecard' | 'predict' | 'chat';
type DesktopMainTab = 'feed' | 'scorecard';

export default function MatchDetailPage() {
  const params = useParams<{ id: string }>();
  const matchId = params?.id || 'demo';
  const [tab, setTab] = useState<TabKey>('live');
  const [desktopTab, setDesktopTab] = useState<DesktopMainTab>('feed');

  useMatchSocket(matchId);

  return (
    <AppShell>
      {/* Mobile Layout (unchanged) */}
      <div className="md:hidden max-w-3xl mx-auto space-y-4">
        <ScoreboardCard matchId={matchId} />

        <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-1">
          {(
            [
              { key: 'live', label: 'Live' },
              { key: 'scorecard', label: 'Scorecard' },
              { key: 'predict', label: 'Predict' },
              { key: 'chat', label: 'Chat' },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`py-2 rounded-lg text-xs font-bold transition ${
                tab === t.key
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'live' && (
          <div className="space-y-4">
            <CommentaryPanel matchId={matchId} />
            <MatchChartsPanel matchId={matchId} />
            <PredictionPanel matchId={matchId} />
            <AskMatchPanel matchId={matchId} />
          </div>
        )}

        {tab === 'scorecard' && <ScorecardPanel matchId={matchId} />}
        {tab === 'predict' && <PredictionPanel matchId={matchId} />}
        {tab === 'chat' && <ChatPanel matchId={matchId} />}
      </div>

      {/* Laptop / Desktop Editorial Broadcast Layout */}
      <div className="hidden md:grid md:grid-cols-12 gap-6 items-start">
        {/* Left Primary Broadcast Column (8 cols) */}
        <div className="md:col-span-7 lg:col-span-8 space-y-5">
          <ScoreboardCard matchId={matchId} />

          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setDesktopTab('feed')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
                  desktopTab === 'feed'
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                Live Commentary & Analytics
              </button>
              <button
                onClick={() => setDesktopTab('scorecard')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
                  desktopTab === 'scorecard'
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                Full Scorecard
              </button>
            </div>
            <span className="text-[11px] text-[var(--text-muted)]">
              Live Match Feed
            </span>
          </div>

          {desktopTab === 'feed' ? (
            <div className="space-y-5">
              <MatchChartsPanel matchId={matchId} />
              <CommentaryPanel matchId={matchId} />
            </div>
          ) : (
            <ScorecardPanel matchId={matchId} />
          )}
        </div>

        {/* Right Interactive Sidebar (4 cols) */}
        <aside className="md:col-span-5 lg:col-span-4 space-y-5 md:sticky md:top-20">
          <PredictionPanel matchId={matchId} />
          <AskMatchPanel matchId={matchId} />
          <ChatPanel matchId={matchId} />
        </aside>
      </div>
    </AppShell>
  );
}
