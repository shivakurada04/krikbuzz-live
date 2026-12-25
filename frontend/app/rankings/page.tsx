'use client';

import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/services/api';
import { PlayerAvatar } from '@/components/PlayerAvatar';

type CategoryKey = 'Batting' | 'Bowling' | 'AllRounder' | 'Teams';
type FormatKey = 'TEST' | 'ODI' | 'T20';

interface PlayerRow {
  pos: number;
  trend: 'up' | 'down' | 'same';
  name: string;
  country: string;
  points: number;
}

interface TeamRow {
  pos: number;
  trend: 'up' | 'down' | 'same';
  team: string;
  rating: number;
  points: number;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function RankingsContent() {
  const searchParams = useSearchParams();
  const gender = searchParams.get('gender') === 'women' ? 'women' : 'men';
  const [category, setCategory] = useState<CategoryKey>('Batting');
  const [format, setFormat] = useState<FormatKey>(gender === 'women' ? 'ODI' : 'TEST');

  const { data, isLoading } = useQuery({
    queryKey: ['portal-rankings', gender],
    queryFn: () =>
      apiFetch<{
        gender: string;
        rankings: {
          Batting: Record<string, PlayerRow[]>;
          Bowling: Record<string, PlayerRow[]>;
          AllRounder: Record<string, PlayerRow[]>;
          Teams: Record<string, TeamRow[]>;
        };
      }>(`/portal/rankings?gender=${gender}`),
  });

  const formats: FormatKey[] = gender === 'women' ? ['ODI', 'T20'] : ['TEST', 'ODI', 'T20'];
  const effectiveFormat: FormatKey = formats.includes(format) ? format : formats[0];
  const categoryData = data?.rankings?.[category];
  const rows = (categoryData?.[effectiveFormat] || []) as Array<PlayerRow | TeamRow>;

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl md:text-2xl font-extrabold text-[var(--text-primary)] tracking-tight">
          ICC {gender === 'women' ? "Women's" : "Men's"} Cricket Rankings
        </h1>

        <div className="flex gap-2">
          <Link
            href="/rankings?gender=men"
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
              gender === 'men'
                ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)]'
            }`}
          >
            Men
          </Link>
          <Link
            href="/rankings?gender=women"
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
              gender === 'women'
                ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)]'
            }`}
          >
            Women
          </Link>
        </div>
      </div>

      {/* Category Underline Tabs (Batting | Bowling | All Rounder | Teams) */}
      <div className="border-b border-[var(--border-subtle)] flex items-center gap-6 overflow-x-auto">
        {(
          [
            { key: 'Batting', label: 'Batting' },
            { key: 'Bowling', label: 'Bowling' },
            { key: 'AllRounder', label: 'All Rounder' },
            { key: 'Teams', label: 'Teams' },
          ] as const
        ).map((tab) => {
          const active = category === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setCategory(tab.key)}
              className={`pb-2.5 text-sm font-semibold border-b-2 transition whitespace-nowrap ${
                active
                  ? 'border-[var(--accent)] text-[var(--accent)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Format Pills (TEST | ODI | T20) */}
      <div className="flex items-center gap-2.5">
        {formats.map((f) => {
          const active = effectiveFormat === f;
          return (
            <button
              key={f}
              onClick={() => setFormat(f)}
              className={`px-5 py-1.5 rounded-full text-xs font-bold border transition ${
                active
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]'
                  : 'bg-[var(--bg-surface)] text-[var(--accent)] border-[var(--accent)]/50 hover:border-[var(--accent)]'
              }`}
            >
              {f}
            </button>
          );
        })}
      </div>

      {/* Rankings Table */}
      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden shadow-sm">
        {isLoading ? (
          <div className="p-6 text-xs text-[var(--text-muted)]">Loading ICC rankings...</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[var(--accent-soft)] text-[var(--text-primary)] text-xs font-bold">
                <th className="py-2.5 px-4 w-16">Rank</th>
                <th className="py-2.5 px-2 w-12"></th>
                <th className="py-2.5 px-4">{category === 'Teams' ? 'Team' : 'Player'}</th>
                {category === 'Teams' && <th className="py-2.5 px-4 text-right">Rating</th>}
                <th className="py-2.5 px-4 text-right">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {rows.map((row) => {
                const isTeam = category === 'Teams';
                const displayName = isTeam ? (row as TeamRow).team : (row as PlayerRow).name;
                const subLabel = isTeam ? '' : (row as PlayerRow).country;
                return (
                  <tr key={row.pos} className="hover:bg-[var(--bg-elevated)]/40 transition">
                    <td className="py-3.5 px-4 text-sm font-semibold text-[var(--text-primary)]">
                      {row.pos}
                    </td>
                    <td className="py-3.5 px-2 text-center text-xs">
                      {row.trend === 'up' && <span className="text-emerald-500">▲</span>}
                      {row.trend === 'down' && <span className="text-red-500">▼</span>}
                      {row.trend === 'same' && <span className="text-[var(--text-muted)]">--</span>}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <PlayerAvatar name={displayName} country={isTeam ? displayName : subLabel} />
                        <div>
                          <div className="text-sm font-semibold text-[var(--text-primary)]">
                            {displayName}
                          </div>
                          {subLabel && (
                            <div className="text-xs text-[var(--text-muted)]">{subLabel}</div>
                          )}
                        </div>
                      </div>
                    </td>
                    {isTeam && (
                      <td className="py-3.5 px-4 text-right text-sm font-bold text-[var(--accent)]">
                        {(row as TeamRow).rating}
                      </td>
                    )}
                    <td className="py-3.5 px-4 text-right text-sm font-semibold text-[var(--text-primary)]">
                      {row.points}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default function RankingsPage() {
  return (
    <AppShell>
      <Suspense fallback={<div className="text-xs text-[var(--text-muted)]">Loading...</div>}>
        <RankingsContent />
      </Suspense>
    </AppShell>
  );
}
