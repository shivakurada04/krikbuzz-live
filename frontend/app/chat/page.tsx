'use client';

import React from 'react';
import { AppShell } from '@/components/AppShell';
import { useMatchSocket } from '@/hooks/useMatchSocket';
import { ChatPanel } from '@/components/ChatPanel';

export default function ChatPage() {
  useMatchSocket('demo');
  return (
    <AppShell>
      <div className="max-w-2xl mx-auto">
        <ChatPanel matchId="demo" />
      </div>
    </AppShell>
  );
}
