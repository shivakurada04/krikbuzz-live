'use client';

import React from 'react';
import { AppShell } from '@/components/AppShell';
import { AskMatchPanel } from '@/components/AskMatchPanel';

export default function AskPage() {
  return (
    <AppShell>
      <div className="max-w-2xl mx-auto">
        <AskMatchPanel matchId="demo" />
      </div>
    </AppShell>
  );
}
