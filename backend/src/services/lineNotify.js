import crypto from 'node:crypto';

export function getLineConfigStatus() {
  return {
    configured: Boolean(process.env.LINE_CHANNEL_ACCESS_TOKEN),
    webhook_secret_configured: Boolean(process.env.LINE_CHANNEL_SECRET),
    default_user_configured: Boolean(process.env.LINE_DEFAULT_USER_ID),
  };
}

export function verifyLineSignature(rawBody, signatureHeader) {
  const secret = process.env.LINE_CHANNEL_SECRET;
  if (!secret) return true; // allow local testing when secret not configured
  if (!signatureHeader) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('base64');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signatureHeader));
}

/**
 * Send push notification via LINE Messaging API (#7).
 * Falls back to recording a simulated notification if LINE_CHANNEL_ACCESS_TOKEN is not set.
 */
export async function sendLineNotification(db, { orderId, recipient, message, lineUserId }) {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  const targetUserId = lineUserId || process.env.LINE_DEFAULT_USER_ID;
  let deliveryStatus = 'simulated';
  let errorDetail = null;

  if (token && targetUserId) {
    try {
      const res = await fetch('https://api.line.me/v2/bot/message/push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          to: targetUserId,
          messages: [{ type: 'text', text: message }],
        }),
      });
      deliveryStatus = res.ok ? 'sent' : `failed_${res.status}`;
      if (!res.ok) {
        errorDetail = await res.text().catch(() => `HTTP ${res.status}`);
      }
    } catch (err) {
      deliveryStatus = 'failed_network';
      errorDetail = err instanceof Error ? err.message : 'Network error';
    }
  }

  const inserted = db
    .prepare(
      `INSERT INTO notifications (order_id, channel, recipient, message, status)
       VALUES (?, 'LINE_OA', ?, ?, ?)`
    )
    .run(orderId, String(recipient || targetUserId || '-'), message, deliveryStatus);

  return {
    id: Number(inserted.lastInsertRowid),
    channel: 'LINE_OA',
    status: deliveryStatus,
    error: errorDetail,
  };
}
