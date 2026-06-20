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

export async function fetchQuote(symbol) {
  const normalized = normalizeSymbol(symbol);
  if (isTaiwanListedSymbol(normalized)) return fetchTwseQuote(normalized);

  const demo = DEMO_QUOTES[normalized];
  if (demo) {
    return {
      symbol: normalized,
      ...demo,
      source: 'demo',
      delayed: true,
    };
  }

  throw new Error('Only TWSE four-digit stock symbols are supported for live quotes.');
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
