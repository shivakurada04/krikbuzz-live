'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  Radio,
  Trophy,
  MessageSquare,
  User,
  ShieldCheck,
  Sun,
  Moon,
  ChevronDown,
} from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useThemeStore } from '@/stores/themeStore';

const NEWS_CATEGORIES = [
  'All Stories',
  'Premium Editorials',
  'Latest News',
  'Topics',
  'Spotlight',
  'Opinions',
  'Specials',
  'Stats & Analysis',
  'Interviews',
  'Live Blogs',
  'Harsha Bhogle',
];

const TEST_TEAMS = [
  'India',
  'Afghanistan',
  'Ireland',
  'Pakistan',
  'Australia',
  'Sri Lanka',
  'Bangladesh',
  'England',
  'West Indies',
  'South Africa',
  'Zimbabwe',
  'New Zealand',
];

const ASSOCIATE_TEAMS = [
  'Uganda',
  'Malaysia',
  'Nepal',
  'Germany',
  'Namibia',
  'Denmark',
  'Singapore',
  'Papua New Guinea',
  'Kuwait',
  'Vanuatu',
  'Jersey',
  'Oman',
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const [openMenu, setOpenMenu] = useState<'news' | 'teams' | 'rankings' | null>(null);

  const navItems = [
    { href: '/', label: 'Home', icon: Home },
    { href: '/match/demo', label: 'Live', icon: Radio },
    { href: '/leaderboard', label: 'Ranks', icon: Trophy },
    { href: '/chat', label: 'Chat', icon: MessageSquare },
    { href: '/profile', label: 'Profile', icon: User },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Desktop / Mobile Header */}
      <header
        className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur"
        onMouseLeave={() => setOpenMenu(null)}
      >
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-14 md:h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-1.5 font-bold text-lg md:text-xl tracking-tight shrink-0">
            <span className="text-[var(--text-primary)]">krikbuzz</span>
            <span className="text-[var(--accent)]">live</span>
          </Link>

          {/* Desktop Navigation with Dropdowns */}
          <nav className="hidden md:flex items-center gap-1 text-sm font-medium relative">
            <Link
              href="/match/demo"
              className={`px-3 py-1.5 rounded-lg transition ${
                pathname.startsWith('/match')
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
              }`}
            >
              Live Scores
            </Link>

            <Link
              href="/schedule"
              className={`px-3 py-1.5 rounded-lg transition ${
                pathname.startsWith('/schedule')
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
              }`}
            >
              Schedule
            </Link>

            {/* News Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setOpenMenu('news')}
            >
              <Link
                href="/news"
                className={`px-3 py-1.5 rounded-lg transition inline-flex items-center gap-1 ${
                  pathname.startsWith('/news')
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
                }`}
              >
                News <ChevronDown className="w-3.5 h-3.5" />
              </Link>
              {openMenu === 'news' && (
                <div className="absolute left-0 top-full pt-1 w-52 z-50">
                  <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xl py-1.5">
                    {NEWS_CATEGORIES.map((cat) => (
                      <Link
                        key={cat}
                        href={`/news?category=${encodeURIComponent(cat)}`}
                        onClick={() => setOpenMenu(null)}
                        className="block px-4 py-1.5 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--accent)]"
                      >
                        {cat}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/scorecard"
              className={`px-3 py-1.5 rounded-lg transition ${
                pathname.startsWith('/scorecard')
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
              }`}
            >
              Scorecard
            </Link>

            {/* Teams 2-Column Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setOpenMenu('teams')}
            >
              <Link
                href="/teams"
                className={`px-3 py-1.5 rounded-lg transition inline-flex items-center gap-1 ${
                  pathname.startsWith('/teams')
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
                }`}
              >
                Teams <ChevronDown className="w-3.5 h-3.5" />
              </Link>
              {openMenu === 'teams' && (
                <div className="absolute left-0 top-full pt-1 w-80 z-50">
                  <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xl p-4 grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-[11px] font-bold text-[var(--text-primary)] mb-2 uppercase tracking-wider">
                        Test Teams
                      </div>
                      <div className="space-y-1">
                        {TEST_TEAMS.map((t) => (
                          <Link
                            key={t}
                            href={`/teams?team=${encodeURIComponent(t)}`}
                            onClick={() => setOpenMenu(null)}
                            className="block text-xs text-[var(--text-muted)] hover:text-[var(--accent)] py-0.5"
                          >
                            {t}
                          </Link>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-bold text-[var(--text-primary)] mb-2 uppercase tracking-wider">
                        Associate Teams
                      </div>
                      <div className="space-y-1">
                        {ASSOCIATE_TEAMS.map((t) => (
                          <Link
                            key={t}
                            href={`/teams?team=${encodeURIComponent(t)}`}
                            onClick={() => setOpenMenu(null)}
                            className="block text-xs text-[var(--text-muted)] hover:text-[var(--accent)] py-0.5"
                          >
                            {t}
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Rankings Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setOpenMenu('rankings')}
            >
              <Link
                href="/rankings"
                className={`px-3 py-1.5 rounded-lg transition inline-flex items-center gap-1 ${
                  pathname.startsWith('/rankings') || pathname.startsWith('/leaderboard')
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
                }`}
              >
                Rankings <ChevronDown className="w-3.5 h-3.5" />
              </Link>
              {openMenu === 'rankings' && (
                <div className="absolute left-0 top-full pt-1 w-52 z-50">
                  <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xl py-1.5">
                    <Link
                      href="/rankings?gender=men"
                      onClick={() => setOpenMenu(null)}
                      className="block px-4 py-1.5 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--accent)]"
                    >
                      ICC Rankings - Men
                    </Link>
                    <Link
                      href="/rankings?gender=women"
                      onClick={() => setOpenMenu(null)}
                      className="block px-4 py-1.5 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--accent)]"
                    >
                      ICC Rankings - Women
                    </Link>
                    <Link
                      href="/leaderboard"
                      onClick={() => setOpenMenu(null)}
                      className="block px-4 py-1.5 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--accent)] border-t border-[var(--border-subtle)] mt-1 pt-2"
                    >
                      Fan Prediction Leaderboard
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/ask"
              className={`px-3 py-1.5 rounded-lg transition ${
                pathname.startsWith('/ask')
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
              }`}
            >
              Ask AI
            </Link>

            {user?.role === 'admin' && (
              <Link
                href="/admin"
                className="ml-1 px-3 py-1.5 rounded-lg text-[var(--accent)] hover:bg-[var(--accent-soft)] flex items-center gap-1 font-semibold transition"
              >
                <ShieldCheck className="w-4 h-4" /> Admin
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              className="p-2 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {user ? (
              <Link
                href="/profile"
                className="text-xs font-semibold px-3 py-1.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                {user.name}
              </Link>
            ) : (
              <Link
                href="/login"
                className="text-xs font-bold px-3.5 py-1.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] hover:opacity-90 transition"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>

        {/* Secondary Match & Portal Ticker Strip (visible on both Mobile and Desktop) */}
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70">
          <div className="max-w-7xl mx-auto px-4 md:px-6 h-9 flex items-center gap-4 md:gap-5 text-xs overflow-x-auto">
            <span className="font-bold uppercase tracking-wider text-[11px] text-[var(--text-primary)] shrink-0">
              MATCHES
            </span>
            <Link href="/match/demo" className="text-[var(--accent)] font-semibold hover:underline shrink-0">
              IND vs AUS · Live
            </Link>
            <Link href="/schedule" className="text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0">
              Schedule
            </Link>
            <Link href="/news" className="md:hidden text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0">
              News
            </Link>
            <Link href="/teams" className="md:hidden text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0">
              Teams
            </Link>
            <Link href="/rankings" className="text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0">
              ICC Rankings
            </Link>
            <Link href="/ask" className="md:hidden text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0">
              Ask AI
            </Link>
            <Link href="/leaderboard" className="text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0">
              Leaderboard
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-4 md:py-6">{children}</main>

      {/* Mobile Bottom Navigation (unchanged) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur">
        <div className="grid grid-cols-5 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                  active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
