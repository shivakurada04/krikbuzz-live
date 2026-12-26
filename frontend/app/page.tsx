'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Radio, ArrowRight, Trophy, Users } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/services/api';

interface OverviewResponse {
  liveMatches: Array<{
    id: string;
    title: string;
    format: string;
    status: string;
    toss_text: string;
    teamA: { name: string; short_name: string; logo: string };
    teamB: { name: string; short_name: string; logo: string };
    innings: Array<{
      innings_number: number;
      runs: number;
      wickets: number;
      overs: string;
      battingTeam?: { short_name: string };
    }>;
  }>;
  recentResults: Array<{ id: number; cycle_number: number; result_text: string | null }>;
  upcomingSchedule: Array<{ id: string; series: string; match: string; format: string; startTime: string }>;
  latestNews: Array<{ id: string; category: string; series: string; title: string; summary: string; image?: string; timeAgo: string }>;
  rankingsPreview: Array<{ pos: number; team: string; rating: number }>;
}

export default function HomePage() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['portal-overview'],
    queryFn: () => apiFetch<OverviewResponse>('/portal/overview'),
    refetchInterval: 5000,
  });

  const leadNews = data?.latestNews[0];
  const sideNews = data?.latestNews.slice(1, 6) || [];

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Top Match Cards Row (Cricbuzz-style horizontal cards on desktop, clean stack on mobile) */}
        <section className="space-y-3">
          {isLoading ? (
            <div className="text-xs text-[var(--text-muted)]">Loading live matches...</div>
          ) : isError ? (
            <div className="rounded-2xl bg-red-500/10 border border-red-500/30 p-4 text-xs text-red-500 space-y-1">
              <div className="font-bold">Backend API not reachable</div>
              <p className="opacity-85">
                {(error as Error)?.message || 'Failed to fetch /api/portal/overview'}. Make sure the backend API, PostgreSQL, Redis, and simulator are running (e.g. via{' '}
                <code className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--accent)]">docker compose up --build -d</code>).
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {data?.liveMatches.map((m) => (
                <Link
                  key={m.id}
                  href={`/match/${m.id}`}
                  className="block rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent)] p-4 transition shadow-sm"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent)]">
                      <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-pulse" />
                      {m.status}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">{m.title}</span>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm font-bold text-[var(--text-primary)]">
                      <span>
                        {m.teamA.logo} {m.teamA.name}
                      </span>
                      <span>
                        {m.innings[0]
                          ? `${m.innings[0].runs}/${m.innings[0].wickets} (${m.innings[0].overs})`
                          : '0/0'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm font-bold text-[var(--text-muted)]">
                      <span>
                        {m.teamB.logo} {m.teamB.name}
                      </span>
                      <span className="text-xs">
                        {m.innings[1]
                          ? `${m.innings[1].runs}/${m.innings[1].wickets} (${m.innings[1].overs})`
                          : 'Yet to bat'}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--accent)] font-semibold">
                    <span>{m.toss_text}</span>
                    <span className="inline-flex items-center gap-1">
                      Live Centre <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              ))}

              {/* Upcoming Schedule Cards (visible on Mobile and Desktop) */}
              {data?.upcomingSchedule.slice(0, 2).map((u) => (
                <Link
                  key={u.id}
                  href="/schedule"
                  className="flex flex-col justify-between rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent)] p-4 transition shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] text-[var(--text-muted)] truncate">{u.series}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500/15 text-red-500">
                        {u.format}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-[var(--text-primary)]">{u.match}</div>
                    <div className="text-xs text-[var(--warm-accent)] mt-2 font-medium">{u.startTime}</div>
                  </div>
                  <div className="mt-3 pt-2 border-t border-[var(--border-subtle)] text-[11px] font-bold uppercase text-[var(--text-muted)] text-right">
                    Schedule
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Desktop Quick Access Bar */}
        <section className="hidden md:flex items-center gap-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-5 py-3 shadow-sm">
          <span className="text-sm font-bold text-[var(--text-primary)] mr-2">Quick Access</span>
          <Link
            href="/teams?team=India"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
          >
            <Users className="w-3.5 h-3.5 text-[var(--accent)]" /> India - Men
          </Link>
          <Link
            href="/rankings?gender=women"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
          >
            <Users className="w-3.5 h-3.5 text-[var(--accent)]" /> India - Women
          </Link>
          <Link
            href="/rankings?gender=men"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
          >
            <Trophy className="w-3.5 h-3.5 text-[var(--warm-accent)]" /> ICC Rankings
          </Link>
          <Link
            href="/leaderboard"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
          >
            Fan Leaderboard
          </Link>
        </section>

        {/* Desktop 3-Column Cricbuzz Editorial Portal */}
        <section className="hidden md:grid md:grid-cols-12 gap-5 items-start">
          {/* Left: Latest News */}
          <div className="md:col-span-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--accent)]">
                Latest News
              </h2>
              <Link href="/news" className="text-[11px] text-[var(--text-muted)] hover:text-[var(--accent)]">
                More
              </Link>
            </div>
            <div className="divide-y divide-[var(--border-subtle)]">
              {sideNews.map((n) => (
                <Link key={n.id} href={`/news?category=${encodeURIComponent(n.category)}`} className="block py-2.5 group">
                  <div className="text-xs font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] leading-snug">
                    {n.title}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)] mt-1">{n.timeAgo}</div>
                </Link>
              ))}
            </div>
          </div>

          {/* Center: Featured Match & Lead Story */}
          <div className="md:col-span-6 space-y-4">
            <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden shadow-sm">
              {leadNews?.image && (
                <img
                  src={leadNews.image}
                  alt={leadNews.title}
                  className="w-full h-56 object-cover"
                />
              )}
              <div className="p-5 space-y-3">
              <div className="flex items-center gap-2 text-[var(--accent)] text-xs font-bold uppercase">
                <Radio className="w-4 h-4 animate-pulse" /> {leadNews?.series || 'MATCH CENTRE'}
              </div>
              <h2 className="text-xl font-extrabold text-[var(--text-primary)] leading-tight">
                {leadNews?.title || 'Real-Time Cricket, Over Predictions & Grounded AI'}
              </h2>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                {leadNews?.summary ||
                  'Follow live ball-by-ball scores, match charts, over predictions, and AI insights.'}
              </p>
              <div className="pt-2 flex items-center gap-3">
                <Link
                  href="/match/demo"
                  className="px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-bold hover:opacity-90 transition"
                >
                  Open Live Match Centre
                </Link>
                <Link
                  href="/news"
                  className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                >
                  All Stories
                </Link>
              </div>
              </div>
            </div>

            {data?.recentResults && data.recentResults.length > 0 && (
              <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-2 shadow-sm">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Recent Demo Match Results
                </h3>
                {data.recentResults.map((r) => (
                  <div key={r.id} className="text-xs text-[var(--text-primary)] flex justify-between py-1 border-b border-[var(--border-subtle)] last:border-0">
                    <span>Game #{r.cycle_number}</span>
                    <span className="font-semibold text-[var(--accent)]">{r.result_text || 'Completed'}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: ICC T20I Rankings Snapshot */}
          <div className="md:col-span-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--accent)]">
                ICC T20I Rankings
              </h2>
              <Link href="/rankings" className="text-[11px] text-[var(--text-muted)] hover:text-[var(--accent)]">
                Full Table
              </Link>
            </div>
            <div className="space-y-2">
              {data?.rankingsPreview.map((r) => (
                <div key={r.pos} className="flex items-center justify-between text-xs py-1 border-b border-[var(--border-subtle)] last:border-0">
                  <span className="text-[var(--text-primary)] font-medium">
                    {r.pos}. {r.team}
                  </span>
                  <span className="font-bold text-[var(--accent)]">{r.rating}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
