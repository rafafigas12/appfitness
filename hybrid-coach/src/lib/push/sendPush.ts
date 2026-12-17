import * as webpush from 'web-push';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface StoredSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushPayload {
  title: string;
  body: string;
  url: string;
}

let vapidConfigured = false;

function ensureVapidConfigured() {
  if (vapidConfigured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || 'mailto:coach@hybridcoach.app';

  if (!pub || !priv) return false;
  webpush.setVapidDetails(subject, pub, priv);
  vapidConfigured = true;
  return true;
}

export async function sendPushBatch(
  supabase: SupabaseClient,
  subscriptions: StoredSubscription[],
  payload: PushPayload
): Promise<number> {
  if (!ensureVapidConfigured() || subscriptions.length === 0) return 0;

  let sentCount = 0;
  const body = JSON.stringify(payload);

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          body
        );
        sentCount++;
      } catch (err: unknown) {
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode: number }).statusCode)
            : 0;

        // Subscrição expirada ou revogada pelo utilizador -> limpar da BD
        if (statusCode === 404 || statusCode === 410) {
          await supabase.rpc('remove_push_subscription_by_endpoint', {
            p_endpoint: sub.endpoint,
          });
        }
      }
    })
  );

  return sentCount;
}
