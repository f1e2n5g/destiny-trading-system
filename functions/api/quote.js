import { json } from '../../shared/http.js';
import { fetchQuote, normalizeSymbol } from '../../shared/twse.js';

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const market = url.searchParams.get('market') || '';
  const rawSymbols = url.searchParams.get('symbol') || url.searchParams.get('symbols') || '';
  // 期權 OCC 代號含字母+數字，不可被當成多檔分隔；僅以逗號/直線分隔多檔
  const symbols = rawSymbols
    .split(/[|,]/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (!symbols.length) {
    return json({ error: 'Missing symbol query parameter.' }, { status: 400 });
  }

  const quotes = await Promise.all(symbols.map(async (symbol) => {
    try {
      const quote = await fetchQuote(symbol, market);
      const { raw, ...publicQuote } = quote;
      return publicQuote;
    } catch (error) {
      return { symbol: normalizeSymbol(symbol), error: error.message };
    }
  }));

  if (url.searchParams.has('symbols') || rawSymbols.includes(',') || rawSymbols.includes('|')) {
    return json({ quotes }, { headers: { 'cache-control': 'public, max-age=15' } });
  }

  const quote = quotes[0];
  return json(quote, {
    status: quote.error ? 502 : 200,
    headers: { 'cache-control': 'public, max-age=15' },
  });
}
