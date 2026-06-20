import { json } from '../../shared/http.js';
import { fetchTwseHistory, twseHistoryRow } from '../../shared/twse.js';

function exactTwseDate(date) {
  return `${Number(date.slice(0, 4)) - 1911}${date.slice(4, 6)}${date.slice(6, 8)}`;
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const symbol = url.searchParams.get('symbol') || '';
  const date = String(url.searchParams.get('date') || url.searchParams.get('month') || '').replaceAll('-', '');

  try {
    const { symbol: normalizedSymbol, queryDate, payload } = await fetchTwseHistory(symbol, date);
    const rows = (payload.data || []).map((row) => twseHistoryRow(payload.fields || [], row));
    const exactDate = date.length === 8
      ? rows.find((row) => row.date?.replaceAll('/', '') === exactTwseDate(date))
      : null;

    return json({
      symbol: normalizedSymbol,
      queryDate,
      title: payload.title,
      fields: payload.fields,
      rows: exactDate ? [exactDate] : rows,
      source: 'twse',
    }, { headers: { 'cache-control': 'public, max-age=300' } });
  } catch (error) {
    return json({ error: error.message }, { status: error.message.includes('Use ') ? 400 : 502 });
  }
}
