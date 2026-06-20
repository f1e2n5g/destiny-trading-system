import { calculateDailyScore, normalizeDate } from './scoring.js';
import { getActiveProfile, upsertDailyScore } from './scoring-store.js';
import { fetchQuote, isTaiwanListedSymbol, normalizeSymbol } from './twse.js';

function datePath(dateText) {
  const [year, month, day] = normalizeDate(dateText).split('-');
  return `${year}/${month}/${day}`;
}

function riskForPosition(position, quote, marketConfig) {
  const price = quote.price || position.strike * 1.1;
  const pct = ((price - position.strike) / position.strike) * 100;
  let risk = 'SAFE';
  if (pct < 0) risk = 'BREACHED';
  else if (pct < marketConfig.dangerPct) risk = 'DANGER';
  else if (pct < marketConfig.warningPct) risk = 'WARNING';
  return { price, pct_from_strike: Math.round(pct * 100) / 100, risk };
}

async function putJson(bucket, key, value) {
  if (!bucket) return null;
  await bucket.put(key, JSON.stringify(value, null, 2), {
    httpMetadata: { contentType: 'application/json; charset=utf-8' },
  });
  return key;
}

export async function buildMarketSnapshot(config, symbols = []) {
  const positions = config.market?.defaultPositions || [];
  const wantedSymbols = [...new Set([
    ...positions.map((position) => position.ticker),
    ...symbols,
  ].map(normalizeSymbol).filter(Boolean))];

  const quotes = await Promise.all(wantedSymbols.map(async (symbol) => {
    try {
      return await fetchQuote(symbol);
    } catch (error) {
      return { symbol, error: error.message };
    }
  }));
  const bySymbol = Object.fromEntries(quotes.map((quote) => [quote.symbol, quote]));

  const position_status = positions.map((position) => {
    const quote = bySymbol[normalizeSymbol(position.ticker)] || {};
    return {
      ...position,
      quote,
      ...riskForPosition(position, quote, config.market || {}),
    };
  });

  return { quotes, position_status };
}

export async function generateDailySnapshot(env, { date, meta = {}, symbols = [], trigger = 'manual' } = {}) {
  const normalizedDate = normalizeDate(date);
  const { profile, version } = await getActiveProfile(env);
  const score = calculateDailyScore({
    date: normalizedDate,
    meta,
    config: version.config,
    profileVersionId: version.id,
  });
  const market = await buildMarketSnapshot(version.config, symbols);
  const dayPath = datePath(normalizedDate);

  const rawQuoteKeys = [];
  for (const quote of market.quotes) {
    if (!quote.error && isTaiwanListedSymbol(quote.symbol)) {
      const key = `twse/raw/${dayPath}/${quote.symbol}.json`;
      await putJson(env.SNAPSHOTS, key, quote.raw || quote);
      rawQuoteKeys.push(key);
    }
  }

  const snapshot = {
    trigger,
    created_at: new Date().toISOString(),
    profile,
    version: {
      id: version.id,
      version: version.version,
      label: version.label,
    },
    score,
    market,
    raw_quote_keys: rawQuoteKeys,
  };
  const snapshotKey = `scores/${dayPath}/${version.id}.json`;
  await putJson(env.SNAPSHOTS, snapshotKey, snapshot);

  await upsertDailyScore(env, {
    score_date: normalizedDate,
    profile_version_id: version.id,
    composite_score: score.composite_score,
    level: score.level,
    snapshot_key: snapshotKey,
    quote_snapshot_key: rawQuoteKeys[0] || null,
    summary: {
      trigger,
      profile_label: version.label,
      raw_quote_keys: rawQuoteKeys,
      market: market.position_status.map((position) => ({
        ticker: position.ticker,
        risk: position.risk,
        pct_from_strike: position.pct_from_strike,
      })),
    },
  });

  return { snapshot_key: snapshotKey, raw_quote_keys: rawQuoteKeys, snapshot };
}
