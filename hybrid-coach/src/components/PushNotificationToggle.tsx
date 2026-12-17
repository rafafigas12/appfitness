'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Bell, BellOff } from 'lucide-react';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function PushNotificationToggle() {
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      return;
    }

    setSupported(true);

    navigator.serviceWorker.getRegistration('/sw.js').then(async (reg) => {
      if (!reg) return;
      const sub = await reg.pushManager.getSubscription();
      if (sub) setEnabled(true);
    });
  }, []);

  async function handleToggle() {
    setLoading(true);
    setHint(null);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const reg = await navigator.serviceWorker.register('/sw.js');

      if (enabled) {
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await supabase
            .from('push_subscriptions')
            .delete()
            .eq('endpoint', sub.endpoint);
          await sub.unsubscribe();
        }
        setEnabled(false);
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setHint('Permissão bloqueada nas definições do browser.');
        return;
      }

      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!vapidKey) {
        setHint('Chave VAPID não configurada.');
        return;
      }

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });

      const json = sub.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
        throw new Error('Subscrição inválida.');
      }

      const { error } = await supabase.from('push_subscriptions').upsert(
        {
          user_id: user.id,
          endpoint: json.endpoint,
          p256dh: json.keys.p256dh,
          auth: json.keys.auth,
        },
        { onConflict: 'endpoint' }
      );

      if (error) throw error;
      setEnabled(true);
    } catch {
      setHint('No iPhone, instala primeiro a app no ecrã principal.');
    } finally {
      setLoading(false);
    }
  }

  if (!supported) return null;

  return (
    <div className="flex flex-col items-end">
      <button
        type="button"
        disabled={loading}
        onClick={handleToggle}
        className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
          enabled
            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
            : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-emerald-500/40'
        }`}
      >
        {enabled ? (
          <Bell className="h-3.5 w-3.5 text-emerald-400" />
        ) : (
          <BellOff className="h-3.5 w-3.5 text-zinc-400" />
        )}
        {loading
          ? 'A configurar...'
          : enabled
          ? 'Notificações Ativas'
          : 'Ativar Notificações'}
      </button>
      {hint && <span className="mt-1 text-[10px] text-amber-400">{hint}</span>}
    </div>
  );
}
