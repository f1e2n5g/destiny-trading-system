import { json, errorJson } from '../../shared/http.js';
import { fetchCboeChain } from '../../shared/twse.js';

// 期權合約查詢：
//   /api/options?underlying=NVDA            -> { expiries: [...] }
//   /api/options?underlying=NVDA&expiry=... -> { strikes: [...] }
export async function onRequestGet(context) {
  try {
    const url = new URL(context.request.url);
    const underlying = url.searchParams.get('underlying');
    const expiry = url.searchParams.get('expiry') || '';
    if (!underlying) return json({ error: 'Missing underlying parameter.' }, { status: 400 });
    const data = await fetchCboeChain(underlying, expiry);
    return json(data, { headers: { 'cache-control': 'public, max-age=300' } });
  } catch (error) {
    return errorJson(error);
  }
}
