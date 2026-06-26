export function json(data, init = {}) {
  const headers = new Headers(init.headers || {});
  headers.set('content-type', 'application/json; charset=utf-8');
  if (!headers.has('cache-control')) headers.set('cache-control', 'no-store');
  // 允許靜態頁面從別處（預覽、CodePen、file://）跨域讀取公開 API。
  // 注意：/api/ask 另有同源檢查保護金鑰，不受此影響。
  if (!headers.has('access-control-allow-origin')) headers.set('access-control-allow-origin', '*');
  return new Response(JSON.stringify(data), { ...init, headers });
}

export function errorJson(error, fallbackStatus = 500) {
  return json(
    { error: error.message || 'Internal error' },
    { status: error.status || fallbackStatus },
  );
}
