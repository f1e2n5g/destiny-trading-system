// 輕量級速率限制（記憶體版，盡力而為）。
// 注意：Cloudflare 會有多個 isolate，這只能擋住單一 isolate 內的爆量；
// 若要嚴格限制，建議改用 KV / Durable Object 或加上 Turnstile。
const buckets = new Map(); // key -> [timestamps]

export function clientIp(request) {
  return (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for') ||
    'unknown'
  );
}

export function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  const recent = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    const retryAfter = Math.max(1, Math.ceil((windowMs - (now - recent[0])) / 1000));
    buckets.set(key, recent);
    return { ok: false, retryAfter };
  }
  recent.push(now);
  buckets.set(key, recent);
  if (buckets.size > 5000) buckets.clear(); // 防止無限增長
  return { ok: true };
}
