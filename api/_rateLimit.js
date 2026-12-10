/**
 * api/_rateLimit.js
 * Rate limiter leve em memória por IP + rota para proteção contra spam e força bruta
 * nas funções serverless da Vercel.
 */

const buckets = new Map();
const MAX_BUCKETS = 2000;

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'] || req.headers['x-real-ip'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function cleanupExpired(now) {
  if (buckets.size <= MAX_BUCKETS) return;
  for (const [k, entry] of buckets.entries()) {
    if (entry.resetAt <= now) {
      buckets.delete(k);
    }
  }
}

export function applyRateLimit(req, res, { limit = 90, windowMs = 60_000 } = {}) {
  const now = Date.now();
  cleanupExpired(now);

  const ip = getClientIp(req);
  const route = String(req.url || '/api').split('?')[0];
  const key = `${ip}:${route}`;

  let entry = buckets.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 1, resetAt: now + windowMs };
    buckets.set(key, entry);
  } else {
    entry.count += 1;
  }

  const remaining = Math.max(0, limit - entry.count);
  res.setHeader('X-RateLimit-Limit', String(limit));
  res.setHeader('X-RateLimit-Remaining', String(remaining));

  if (entry.count > limit) {
    const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retryAfter));
    res.status(429).json({
      success: false,
      error: 'Muitas requisições em pouco tempo. Aguarde alguns segundos e tente novamente.'
    });
    return true;
  }

  return false;
}
