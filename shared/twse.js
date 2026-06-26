const DEMO_QUOTES = {
  GOOG: { price: 367.46, name: 'Alphabet Inc.', currency: 'USD' },
  NVDA: { price: 210.69, name: 'NVIDIA Corp.', currency: 'USD' },
};

export function normalizeSymbol(value) {
  return String(value || '').trim().toUpperCase().replace(/\.TW$/, '');
}

export function isTaiwanListedSymbol(symbol) {
  return /^\d{4}$/.test(symbol);
}

export function numeric(value) {
  const parsed = Number(String(value || '').replace(/[,+]/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
}

export async function fetchTwseQuote(symbol) {
  const normalized = normalizeSymbol(symbol);
  const endpoint = new URL('https://mis.twse.com.tw/stock/api/getStockInfo.jsp');
  endpoint.searchParams.set('json', '1');
  endpoint.searchParams.set('delay', '0');
  endpoint.searchParams.set('ex_ch', `tse_${normalized}.tw`);

  const response = await fetch(endpoint, {
    headers: {
      'user-agent': 'Mozilla/5.0',
      referer: `https://mis.twse.com.tw/stock/fibest.jsp?stock=${normalized}`,
    },
  });

  if (!response.ok) throw new Error(`TWSE quote request failed with ${response.status}`);

  const payload = await response.json();
  const item = payload?.msgArray?.[0];
  if (!item || payload.rtcode !== '0000') {
    throw new Error(payload?.rtmessage || 'TWSE quote not found');
  }

  const price = numeric(item.z) ?? numeric(item.pz) ?? numeric(item.y);
  if (price === null) throw new Error('TWSE quote price is unavailable');

  return {
    symbol: normalized,
    name: item.n,
    fullName: item.nf,
    price,
    open: numeric(item.o),
    high: numeric(item.h),
    low: numeric(item.l),
    previousClose: numeric(item.y),
    volume: numeric(item.v),
    tradeDate: item.d,
    tradeTime: item.t,
    currency: 'TWD',
    exchange: item.ex,
    source: 'twse',
    delayed: payload.userDelay ? payload.userDelay > 0 : true,
    raw: payload,
  };
}

// 美股 / ETF / 台股(.TW) 即時報價：Yahoo Finance chart endpoint
export async function fetchYahooQuote(symbol) {
  const s = String(symbol || '').trim();
  if (!s) throw new Error('Missing symbol.');
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?range=1d&interval=1d`;
  const response = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' } });
  if (!response.ok) throw new Error(`Yahoo quote request failed with ${response.status}`);
  const payload = await response.json();
  const meta = payload?.chart?.result?.[0]?.meta;
  const price = meta?.regularMarketPrice;
  if (price == null) throw new Error('Yahoo quote price is unavailable');
  return {
    symbol: (meta.symbol || s).toUpperCase(),
    name: meta.shortName || meta.longName || meta.symbol || s,
    price,
    previousClose: meta.chartPreviousClose ?? meta.previousClose ?? null,
    currency: meta.currency || 'USD',
    exchange: meta.fullExchangeName || meta.exchangeName || '',
    source: 'yahoo',
    delayed: (meta.exchangeDataDelayedBy ?? 0) > 0,
    raw: meta,
  };
}

// 期權即時報價：CBOE 延遲報價（依 OCC 合約代號，如 NVDA260116C00200000）
const OCC_RE = /^([A-Z]+)(\d{6})([CP])(\d{8})$/;
export async function fetchCboeOption(symbol) {
  const occ = String(symbol || '').trim().toUpperCase();
  const m = occ.match(OCC_RE);
  if (!m) throw new Error('期權需用 OCC 合約代號，例如 NVDA260116C00200000');
  const root = m[1];
  const url = `https://cdn.cboe.com/api/global/delayed_quotes/options/${root}.json`;
  const response = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' } });
  if (!response.ok) throw new Error(`CBOE option request failed with ${response.status}`);
  const payload = await response.json();
  const opt = (payload?.data?.options || []).find((o) => o.option === occ);
  if (!opt) throw new Error('找不到此期權合約（可能已到期或代號錯誤）');
  const mid = (Number(opt.bid) + Number(opt.ask)) / 2;
  const price = Number(opt.last_trade_price) || (Number.isFinite(mid) ? mid : 0);
  const strike = Number(m[4]) / 1000;
  const expiry = `20${m[2].slice(0, 2)}-${m[2].slice(2, 4)}-${m[2].slice(4, 6)}`;
  return {
    symbol: occ,
    name: `${root} ${m[3] === 'C' ? 'Call' : 'Put'} ${strike} ${expiry}`,
    price,
    bid: Number(opt.bid),
    ask: Number(opt.ask),
    strike,
    expiry,
    option_type: m[3] === 'C' ? 'call' : 'put',
    underlying: root,
    underlying_price: Number(payload?.data?.current_price) || null,
    currency: 'USD',
    source: 'cboe',
    delayed: true,
  };
}

// 取得某標的的期權「可選到期日 / 可選履約價」，讓前端用下拉選真實合約，避免選到不存在的合約
export async function fetchCboeChain(underlying, expiry) {
  const root = String(underlying || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
  if (!root) throw new Error('請先輸入標的代號');
  const url = `https://cdn.cboe.com/api/global/delayed_quotes/options/${root}.json`;
  const response = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' } });
  if (!response.ok) throw new Error(`CBOE chain request failed with ${response.status}`);
  const payload = await response.json();
  const opts = payload?.data?.options || [];
  if (!opts.length) throw new Error('查無此標的的美股期權（CBOE 主要涵蓋美股）');

  const expSet = new Set();
  const strikeSet = new Set();
  for (const o of opts) {
    const m = String(o.option).match(OCC_RE);
    if (!m) continue;
    const e = `20${m[2].slice(0, 2)}-${m[2].slice(2, 4)}-${m[2].slice(4, 6)}`;
    if (expiry) {
      if (e === expiry) strikeSet.add(Number(m[4]) / 1000);
    } else {
      expSet.add(e);
    }
  }
  return {
    underlying: root,
    price: Number(payload?.data?.current_price) || null,
    expiries: expiry ? undefined : [...expSet].sort(),
    expiry: expiry || undefined,
    strikes: expiry ? [...strikeSet].sort((a, b) => a - b) : undefined,
  };
}

export async function fetchQuote(symbol, market) {
  const raw = String(symbol || '').trim();
  const normalized = normalizeSymbol(raw);
  const mk = String(market || '').toLowerCase();

  // 期權（OCC 代號或 market=opt）
  if (mk === 'opt' || OCC_RE.test(raw.toUpperCase())) {
    return fetchCboeOption(raw);
  }
  // 美股 / ETF
  if (mk === 'us') {
    try { return await fetchYahooQuote(normalized); }
    catch (error) {
      const demo = DEMO_QUOTES[normalized];
      if (demo) return { symbol: normalized, ...demo, source: 'demo', delayed: true, error: error.message };
      throw error;
    }
  }
  // 台股：TWSE 即時，失敗退 Yahoo .TW
  if (mk === 'tw' || isTaiwanListedSymbol(normalized)) {
    try { return await fetchTwseQuote(normalized); }
    catch (_) { return fetchYahooQuote(`${normalized}.TW`); }
  }
  // 未指定：先試 Yahoo，再退 demo
  try { return await fetchYahooQuote(normalized); }
  catch (error) {
    const demo = DEMO_QUOTES[normalized];
    if (demo) return { symbol: normalized, ...demo, source: 'demo', delayed: true, error: error.message };
    throw error;
  }
}

export async function fetchTwseHistory(symbol, dateOrMonth) {
  const normalized = normalizeSymbol(symbol);
  const date = String(dateOrMonth || '').replaceAll('-', '').slice(0, 8);
  if (!/^\d{4}$/.test(normalized)) throw new Error('Use a TWSE four-digit stock symbol, for example 2330.');
  if (!/^\d{6,8}$/.test(date)) throw new Error('Use date=YYYYMMDD or month=YYYYMM.');

  const queryDate = date.length === 6 ? `${date}01` : date;
  const endpoint = new URL('https://www.twse.com.tw/exchangeReport/STOCK_DAY');
  endpoint.searchParams.set('response', 'json');
  endpoint.searchParams.set('date', queryDate);
  endpoint.searchParams.set('stockNo', normalized);

  const response = await fetch(endpoint, {
    headers: { 'user-agent': 'Mozilla/5.0' },
  });
  if (!response.ok) throw new Error(`TWSE history request failed with ${response.status}`);

  const payload = await response.json();
  if (payload.stat !== 'OK') throw new Error(payload.stat || 'TWSE history not found');
  return { symbol: normalized, queryDate, payload };
}

export function twseHistoryRow(fields, row) {
  const item = Object.fromEntries(fields.map((field, index) => [field, row[index]]));
  return {
    date: item['日期'],
    volume: numeric(item['成交股數']),
    amount: numeric(item['成交金額']),
    open: numeric(item['開盤價']),
    high: numeric(item['最高價']),
    low: numeric(item['最低價']),
    close: numeric(item['收盤價']),
    change: numeric(item['漲跌價差']),
    transactions: numeric(item['成交筆數']),
    note: item['註記'] || '',
  };
}
