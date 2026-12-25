'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/services/api';

const CATEGORIES = [
  'All Stories',
  'Premium Editorials',
  'Latest News',
  'Spotlight',
  'Opinions',
  'Interviews',
  'Live Blogs',
];

function NewsContent() {
  const searchParams = useSearchParams();
  const category = searchParams.get('category') || 'All Stories';

  const { data, isLoading } = useQuery({
    queryKey: ['portal-news', category],
    queryFn: () =>
      apiFetch<{
        category: string;
        news: Array<{ id: string; category: string; series: string; title: string; summary: string; image?: string; timeAgo: string }>;
      }>(`/portal/news?category=${encodeURIComponent(category)}`),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORIES.map((cat) => (
          <Link
            key={cat}
            href={`/news?category=${encodeURIComponent(cat)}`}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
              category.toLowerCase() === cat.toLowerCase()
                ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
            }`}
          >
            {cat}
          </Link>
        ))}
      </div>

      {isLoading ? (
        <div className="text-xs text-[var(--text-muted)]">Loading stories...</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data?.news.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden shadow-sm"
            >
              {item.image && (
                <img src={item.image} alt={item.title} className="w-full h-40 object-cover" />
              )}
              <div className="p-5 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-[var(--accent)] uppercase">{item.series}</span>
                <span className="text-[var(--text-muted)]">{item.timeAgo}</span>
              </div>
              <h2 className="text-base font-bold text-[var(--text-primary)] leading-snug">
                {item.title}
              </h2>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">{item.summary}</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default function NewsPage() {
  return (
    <AppShell>
      <Suspense fallback={<div className="text-xs text-[var(--text-muted)]">Loading...</div>}>
        <NewsContent />
      </Suspense>
    </AppShell>
  );
}
