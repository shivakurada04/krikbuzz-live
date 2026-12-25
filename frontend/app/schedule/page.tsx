'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/services/api';

export default function SchedulePage() {
  const { data, isLoading } = useQuery({
    queryKey: ['portal-schedule'],
    queryFn: () =>
      apiFetch<{
        schedule: Array<{
          id: string;
          series: string;
          match: string;
          format: string;
          status: string;
          startTime: string;
          venue: string;
        }>;
      }>('/portal/schedule'),
  });

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-4">
        <h1 className="text-base font-bold text-[var(--text-primary)]">Cricket Schedule</h1>
        {isLoading ? (
          <div className="text-xs text-[var(--text-muted)]">Loading schedule...</div>
        ) : (
          <div className="space-y-3">
            {data?.schedule.map((s) => (
              <div
                key={s.id}
                className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-sm"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="font-bold text-[var(--accent)] uppercase">{s.series}</span>
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-muted)] font-semibold">
                      {s.format}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-[var(--text-primary)]">{s.match}</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {s.startTime} · {s.venue}
                  </div>
                </div>
                {s.status === 'LIVE' ? (
                  <Link
                    href="/match/demo"
                    className="px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-bold self-start md:self-center"
                  >
                    Watch Live
                  </Link>
                ) : (
                  <span className="text-xs font-semibold text-[var(--warm-accent)]">{s.status}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
