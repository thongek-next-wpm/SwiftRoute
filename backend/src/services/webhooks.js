import crypto from 'node:crypto';

export function signWebhookPayload(secret, payloadString) {
  return crypto.createHmac('sha256', secret).update(payloadString).digest('hex');
}

/**
 * Dispatch outbound signed webhooks to all active subscribers for the given event (#13).
 */
export async function dispatchWebhookEvent(db, eventName, payload) {
  const hooks = db
    .prepare(`SELECT * FROM webhooks WHERE is_active = 1`)
    .all()
    .filter((h) =>
      String(h.events || '')
        .split(',')
        .map((e) => e.trim())
        .includes(eventName)
    );

  if (hooks.length === 0) return [];

  const body = JSON.stringify({
    event: eventName,
    timestamp: new Date().toISOString(),
    data: payload,
  });

  const results = [];
  for (const hook of hooks) {
    const signature = signWebhookPayload(hook.secret, body);
    let statusLabel = 'delivered';
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(hook.target_url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-SwiftRoute-Event': eventName,
          'X-SwiftRoute-Signature': `sha256=${signature}`,
        },
        body,
        signal: controller.signal,
      });
      clearTimeout(timeout);
      statusLabel = res.ok ? `ok_${res.status}` : `http_${res.status}`;
    } catch {
      statusLabel = 'unreachable';
    }

    db.prepare(`UPDATE webhooks SET last_status = ? WHERE id = ?`).run(statusLabel, hook.id);
    results.push({ webhook_id: hook.id, name: hook.name, status: statusLabel });
  }

  return results;
}
