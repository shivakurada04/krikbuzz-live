'use client';

import React, { useState } from 'react';
import { Bell, BellRing } from 'lucide-react';
import { apiFetch } from '@/services/api';
import { useAuthStore } from '@/stores/authStore';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function WicketAlertButton({ matchId = 'demo' }: { matchId?: string }) {
  const token = useAuthStore((s) => s.token);
  const [subscribed, setSubscribed] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleSubscribe = async () => {
    try {
      if (!('Notification' in window)) {
        setMsg('Notifications unsupported in this browser.');
        return;
      }
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setMsg('Notification permission denied.');
        return;
      }

      const { publicKey } = await apiFetch<{ publicKey: string | null }>(
        '/notifications/vapid-public-key',
      );

      if (publicKey && 'serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey) as unknown as BufferSource,
        });
        const json = sub.toJSON();
        await apiFetch('/notifications/subscribe', {
          method: 'POST',
          token,
          body: JSON.stringify({
            matchId,
            subscription: {
              endpoint: json.endpoint,
              keys: json.keys,
            },
          }),
        });
      }

      setSubscribed(true);
      setMsg('Wicket alerts enabled!');
    } catch (err) {
      setMsg((err as Error).message);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={handleSubscribe}
        className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border transition ${
          subscribed
            ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
            : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--accent)]'
        }`}
        title={msg || 'Enable Wicket Push Notifications'}
      >
        {subscribed ? <BellRing className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
        {subscribed ? 'Wicket Alerts On' : 'Wicket Alerts'}
      </button>
    </div>
  );
}
