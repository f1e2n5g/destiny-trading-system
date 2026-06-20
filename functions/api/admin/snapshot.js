import { requireAdmin } from '../../../shared/admin-auth.js';
import { errorJson, json } from '../../../shared/http.js';
import { generateDailySnapshot } from '../../../shared/snapshots.js';

export async function onRequestPost(context) {
  try {
    const admin = requireAdmin(context.request, context.env);
    const body = await context.request.json().catch(() => ({}));
    const result = await generateDailySnapshot(context.env, {
      date: body.date,
      symbols: body.symbols || [],
      meta: body.meta || {},
      trigger: `admin:${admin.email}`,
    });
    return json({
      ok: true,
      snapshot_key: result.snapshot_key,
      raw_quote_keys: result.raw_quote_keys,
      score: result.snapshot.score,
    });
  } catch (error) {
    return errorJson(error, error.status || 500);
  }
}
