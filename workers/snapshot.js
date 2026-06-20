import { json, errorJson } from '../shared/http.js';
import { generateDailySnapshot } from '../shared/snapshots.js';

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(generateDailySnapshot(env, { trigger: `cron:${event.cron}` }));
  },

  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'GET') {
      return json({
        ok: true,
        service: 'dts-snapshot-worker',
        cron: '30 7 * * *',
      });
    }

    if (request.method !== 'POST' || url.pathname !== '/snapshot') {
      return json({ error: 'Not found.' }, { status: 404 });
    }

    const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!env.SNAPSHOT_TOKEN || token !== env.SNAPSHOT_TOKEN) {
      return json({ error: 'Unauthorized.' }, { status: 401 });
    }

    try {
      const body = await request.json().catch(() => ({}));
      const result = await generateDailySnapshot(env, {
        date: body.date,
        symbols: body.symbols || [],
        meta: body.meta || {},
        trigger: 'worker-http',
      });
      return json({
        ok: true,
        snapshot_key: result.snapshot_key,
        raw_quote_keys: result.raw_quote_keys,
        score: result.snapshot.score,
      });
    } catch (error) {
      return errorJson(error);
    }
  },
};
