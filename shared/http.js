export function json(data, init = {}) {
  const headers = new Headers(init.headers || {});
  headers.set('content-type', 'application/json; charset=utf-8');
  if (!headers.has('cache-control')) headers.set('cache-control', 'no-store');
  return new Response(JSON.stringify(data), { ...init, headers });
}

export function errorJson(error, fallbackStatus = 500) {
  return json(
    { error: error.message || 'Internal error' },
    { status: error.status || fallbackStatus },
  );
}
