import { json, errorJson } from '../../shared/http.js';
import { calculateDailyScore, normalizeDate } from '../../shared/scoring.js';
import { getActiveProfile } from '../../shared/scoring-store.js';
import { buildMarketSnapshot } from '../../shared/snapshots.js';

function metaFromUrl(url) {
  return {
    heluo_gua: url.searchParams.get('heluo_gua'),
    heluo_yao: url.searchParams.get('heluo_yao'),
    qimen_star: url.searchParams.get('qimen_star'),
    qimen_door: url.searchParams.get('qimen_door'),
    jin_suo: url.searchParams.get('jin_suo'),
  };
}

function publicQuote(quote) {
  const { raw, ...rest } = quote;
  return rest;
}

function publicMarket(market) {
  return {
    quotes: market.quotes.map(publicQuote),
    position_status: market.position_status.map((position) => ({
      ...position,
      quote: publicQuote(position.quote || {}),
    })),
  };
}

export async function onRequestGet(context) {
  try {
    const url = new URL(context.request.url);
    const date = normalizeDate(url.searchParams.get('date'));
    const extraSymbols = (url.searchParams.get('symbols') || url.searchParams.get('symbol') || '')
      .split(/[|,]/)
      .map((symbol) => symbol.trim())
      .filter(Boolean);
    const { profile, version } = await getActiveProfile(context.env);
    const score = calculateDailyScore({
      date,
      meta: metaFromUrl(url),
      config: version.config,
      profileVersionId: version.id,
    });
    const market = await buildMarketSnapshot(version.config, extraSymbols);

    return json({
      profile,
      version: {
        id: version.id,
        version: version.version,
        label: version.label,
        created_at: version.created_at,
      },
      score,
      market: publicMarket(market),
    }, { headers: { 'cache-control': 'public, max-age=15' } });
  } catch (error) {
    return errorJson(error);
  }
}
