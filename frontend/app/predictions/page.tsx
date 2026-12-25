'use client';

import React from 'react';
import { AppShell } from '@/components/AppShell';
import { useMatchSocket } from '@/hooks/useMatchSocket';
import { PredictionPanel } from '@/components/PredictionPanel';

export default function PredictionsPage() {
  useMatchSocket('demo');
  return (
    <AppShell>
      <div className="max-w-2xl mx-auto">
        <PredictionPanel matchId="demo" />
      </div>
    </AppShell>
  );
}
