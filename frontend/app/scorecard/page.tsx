'use client';

import React from 'react';
import { AppShell } from '@/components/AppShell';
import { useMatchSocket } from '@/hooks/useMatchSocket';
import { ScorecardPanel } from '@/components/ScorecardPanel';

export default function ScorecardPage() {
  useMatchSocket('demo');
  return (
    <AppShell>
      <div className="max-w-3xl mx-auto">
        <ScorecardPanel matchId="demo" />
      </div>
    </AppShell>
  );
}
