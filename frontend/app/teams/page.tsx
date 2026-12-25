'use client';

import React, { Suspense, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/services/api';
import { PlayerAvatar } from '@/components/PlayerAvatar';

type TeamTab = 'Home' | 'Schedule' | 'Results' | 'News' | 'Stats' | 'Players';

interface TeamsResponse {
  selected: string | null;
  testTeams: Array<{ name: string; code: string; flag: string; rating: number }>;
  associateTeams: string[];
  teamProfile: {
    name: string;
    shortName: string;
    flag: string;
    players: Array<{ id: number; name: string; role: string; battingOrder: number }>;
    stories: Array<{ id: string; series: string; title: string; summary: string; image: string; timeAgo: string }>;
    matches: Array<{ id: string; title: string; teams: string[]; timeText: string; isLive: boolean }>;
    results: Array<{ id: number; cycleNumber: number; resultText: string }>;
  } | null;
}

function TeamsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const selected = searchParams.get('team');
  const [tab, setTab] = useState<TeamTab>('Home');

  const { data, isLoading } = useQuery({
    queryKey: ['portal-teams', selected],
    queryFn: () =>
      apiFetch<TeamsResponse>(
        `/portal/teams${selected ? `?team=${encodeURIComponent(selected)}` : ''}`,
      ),
  });

  const profile = data?.teamProfile;

  if (selected && isLoading) {
    return (
      <div className="p-6 text-xs text-[var(--text-muted)]">
        Loading {selected} National Cricket Team...
      </div>
    );
  }

  if (selected && profile) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl md:text-2xl font-extrabold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
            <span>{profile.flag}</span> {profile.name}
          </h1>
          <div className="flex items-center gap-2">
            <select
              aria-label="Select country"
              value={selected}
              onChange={(e) => {
                setTab('Home');
                router.push(`/teams?team=${encodeURIComponent(e.target.value)}`);
              }}
              className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            >
              {data?.testTeams.map((t) => (
                <option key={t.code} value={t.name}>
                  {t.flag} {t.name}
                </option>
              ))}
              {data?.associateTeams.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <Link
              href="/teams"
              className="text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              All Teams
            </Link>
          </div>
        </div>

        {/* Underline Tabs */}
        <div className="border-b border-[var(--border-subtle)] flex items-center gap-6 overflow-x-auto">
          {(['Home', 'Schedule', 'Results', 'News', 'Stats', 'Players'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`pb-2.5 text-sm font-semibold border-b-2 transition whitespace-nowrap ${
                tab === t
                  ? 'border-[var(--accent)] text-[var(--accent)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* 2-Column Editorial Hub */}
        <div className="grid gap-6 md:grid-cols-12 items-start">
          {/* Left Main Column */}
          <div className="md:col-span-8 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 shadow-sm">
            {(tab === 'Home' || tab === 'News') && (
              <div className="space-y-4">
                <h2 className="text-base font-extrabold text-[var(--text-primary)]">Top Stories</h2>
                <div className="divide-y divide-[var(--border-subtle)]">
                  {profile.stories.map((s) => (
                    <div key={s.id} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row gap-4">
                      <img
                        src={s.image}
                        alt={s.title}
                        className="w-full sm:w-44 h-28 object-cover rounded-xl shrink-0 border border-[var(--border-subtle)]"
                      />
                      <div className="space-y-1">
                        <div className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                          {s.series}
                        </div>
                        <h3 className="text-sm md:text-base font-bold text-[var(--text-primary)] leading-snug">
                          {s.title}
                        </h3>
                        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                          {s.summary}
                        </p>
                        <div className="text-[11px] text-[var(--text-muted)] pt-0.5">{s.timeAgo}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'Players' && (
              <div className="space-y-4">
                <h2 className="text-base font-extrabold text-[var(--text-primary)]">Squad Players</h2>
                {profile.players.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    Active live squad data is available for India and Australia in the Demo Match.
                  </p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {profile.players.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 flex items-center gap-3"
                      >
                        <PlayerAvatar name={p.name} country={selected} />
                        <div>
                          <div className="text-sm font-bold text-[var(--text-primary)]">{p.name}</div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {p.role.replace('_', ' ')} · Order #{p.battingOrder}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'Results' && (
              <div className="space-y-3">
                <h2 className="text-base font-extrabold text-[var(--text-primary)]">Recent Results</h2>
                {profile.results.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">No completed games yet.</p>
                ) : (
                  profile.results.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between py-2.5 border-b border-[var(--border-subtle)] last:border-0 text-xs"
                    >
                      <span className="font-semibold text-[var(--text-primary)]">
                        Demo Game #{r.cycleNumber}
                      </span>
                      <span className="font-bold text-[var(--accent)]">{r.resultText}</span>
                    </div>
                  ))
                )}
              </div>
            )}

            {(tab === 'Schedule' || tab === 'Stats') && (
              <div className="space-y-3">
                <h2 className="text-base font-extrabold text-[var(--text-primary)]">{tab}</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  View live match ball-by-ball stats and full scorecard in the Match Centre.
                </p>
                <Link
                  href="/match/demo"
                  className="inline-block px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-bold"
                >
                  Open Live Match Centre
                </Link>
              </div>
            )}
          </div>

          {/* Right Matches Sidebar */}
          <aside className="md:col-span-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3 shadow-sm">
            <h2 className="text-sm font-extrabold text-[var(--accent)]">Matches</h2>
            <div className="divide-y divide-[var(--border-subtle)]">
              {profile.matches.map((m) => (
                <div key={m.id} className="py-3 first:pt-0 space-y-1">
                  <div className="text-[11px] text-[var(--text-muted)]">{m.title}</div>
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    {m.teams[0]} vs {m.teams[1]}
                  </div>
                  <div className="text-[11px] text-[var(--warm-accent)] font-medium">
                    {m.timeText}
                  </div>
                </div>
              ))}
            </div>
            <Link
              href="/schedule"
              className="block w-full text-center py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-bold hover:opacity-90 transition"
            >
              More Matches
            </Link>
          </aside>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">
          Test Teams
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {data?.testTeams.map((t) => (
            <Link
              key={t.code}
              href={`/teams?team=${encodeURIComponent(t.name)}`}
              className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent)] p-3 flex items-center justify-between transition"
            >
              <div className="flex items-center gap-2">
                <span className="text-lg">{t.flag}</span>
                <span className="text-xs font-bold text-[var(--text-primary)]">{t.name}</span>
              </div>
              <span className="text-[11px] font-semibold text-[var(--accent)]">{t.rating}</span>
            </Link>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">
          Associate Teams
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {data?.associateTeams.map((name) => (
            <Link
              key={name}
              href={`/teams?team=${encodeURIComponent(name)}`}
              className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent)] px-3 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition"
            >
              {name}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function TeamsPage() {
  return (
    <AppShell>
      <Suspense fallback={<div className="text-xs text-[var(--text-muted)]">Loading...</div>}>
        <TeamsContent />
      </Suspense>
    </AppShell>
  );
}
