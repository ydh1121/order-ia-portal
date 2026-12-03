const windowMs = 15 * 60 * 1000;
const encoder = new TextEncoder();
const unavailable = () => Object.assign(new Error('RECOVERY_RATE_UNAVAILABLE'), {status: 503});

function addressKey(request) {
  const value = request.headers.get('CF-Connecting-IP') || '';
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(value)) {
    const parts = value.split('.').map(Number);
    if (parts.every(n => n <= 255)) return parts.join('.');
  }
  if (/^[a-f\d:.]+$/i.test(value) && value.includes(':')) {
    try { return new URL('https://[' + value + ']').hostname; } catch {}
  }
  throw unavailable();
}

async function reserve(env, accountId, origin, now) {
  const db = env.ORDER_PRODUCT_DB || env.ORDER_QA_DB;
  const key = env.RECOVERY_RATE_KEY || env.IA_OWNER_SESSION_KEY;
  if (!db || typeof key !== 'string' || key.length < 32 || !Number.isSafeInteger(now)) throw unavailable();
  if (accountId !== undefined && (typeof accountId !== 'string' || !accountId || accountId.length > 255)) throw unavailable();
  try {
    const hmac = await crypto.subtle.importKey('raw', encoder.encode(key), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
    async function digest(kind, raw) {
      if (raw === undefined) return null;
      const data = encoder.encode('order.recovery.v1/' + kind + '/' + raw);
      return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', hmac, data)), n => n.toString(16).padStart(2, '0')).join('');
    }
    const [source, account] = await Promise.all([digest('edge', origin), digest('member', accountId)]);
    const query = [
      'WITH scopes(value) AS (VALUES (?), (?)), used AS MATERIALIZED (',
      ' SELECT value FROM scopes WHERE value IS NOT NULL AND',
      ' (SELECT COUNT(*) FROM order_recovery_attempt WHERE scope_hash=value AND occurred_ms>?)>=3)',
      'INSERT INTO order_recovery_attempt(scope_hash,occurred_ms)',
      ' SELECT value,? FROM scopes WHERE value IS NOT NULL AND NOT EXISTS(SELECT 1 FROM used)'
    ].join(' ');
    const cutoff = now - windowMs;
    const output = await db.batch([
      db.prepare('DELETE FROM order_recovery_attempt WHERE rowid IN (SELECT rowid FROM order_recovery_attempt WHERE occurred_ms<=? ORDER BY occurred_ms LIMIT 128)').bind(cutoff),
      db.prepare(query).bind(source, account, cutoff, now)
    ]);
    const count = output[1]?.meta?.changes;
    if (count === 0) throw Object.assign(new Error('RECOVERY_RATE_LIMITED'), {status: 429, retryAfter: 900});
    if (count !== Number(Boolean(account)) + Number(Boolean(source))) throw unavailable();
  } catch (error) {
    if (error?.status === 429) throw error;
    throw unavailable();
  }
}

// Call once, before processing an attempt. Only the authenticated account may supply accountId.
export function reserveRecoveryAttempt(env, request, {accountId, now = Date.now()} = {}) {
  return reserve(env, accountId, addressKey(request), now);
}

// For initially anonymous methods, charge the authenticated subject on successful proof.
// The challenge has already consumed the edge scope, so do not charge it a second time.
export function reserveVerifiedRecoveryAccount(env, accountId, {now = Date.now()} = {}) {
  if (!accountId) throw unavailable();
  return reserve(env, accountId, undefined, now);
}
