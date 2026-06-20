export function onRequestGet() {
  return Response.json({
    ok: true,
    service: 'destiny-trading-system',
    mode: 'cloudflare-pages',
  });
}
