'use client';

import React from 'react';

const COUNTRY_COLORS: Record<string, { bg: string; accent: string }> = {
  India: { bg: '#1D4ED8', accent: '#F97316' },
  England: { bg: '#1E3A8A', accent: '#EF4444' },
  Australia: { bg: '#15803D', accent: '#FACC15' },
  'South Africa': { bg: '#166534', accent: '#EAB308' },
  'New Zealand': { bg: '#111827', accent: '#E5E7EB' },
  Pakistan: { bg: '#14532D', accent: '#4ADE80' },
  'Sri Lanka': { bg: '#1E40AF', accent: '#F59E0B' },
  'West Indies': { bg: '#7F1D1D', accent: '#FBBF24' },
  Afghanistan: { bg: '#1D4ED8', accent: '#DC2626' },
  Nepal: { bg: '#1E3A8A', accent: '#EF4444' },
  Zimbabwe: { bg: '#B91C1C', accent: '#FACC15' },
};

export function PlayerAvatar({ name, country }: { name: string; country?: string }) {
  const palette = (country && COUNTRY_COLORS[country]) || { bg: '#059669', accent: '#34D399' };
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <svg
      viewBox="0 0 48 48"
      className="w-10 h-10 rounded-full shrink-0 border border-[var(--border-subtle)] shadow-sm"
      role="img"
      aria-label={name}
    >
      <defs>
        <linearGradient id={`grad-${initials}-${country || 'x'}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={palette.bg} />
          <stop offset="100%" stopColor="#0B0F17" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="24" fill={`url(#grad-${initials}-${country || 'x'})`} />
      {/* Stylized shoulders / jersey */}
      <path d="M9 46 C11 35, 37 35, 39 46 Z" fill={palette.accent} fillOpacity="0.9" />
      <circle cx="24" cy="19" r="8.5" fill="#FDE68A" fillOpacity="0.22" stroke={palette.accent} strokeWidth="1.2" />
      <text
        x="24"
        y="22"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="10"
        fontWeight="700"
        fontFamily="system-ui, sans-serif"
      >
        {initials}
      </text>
    </svg>
  );
}
