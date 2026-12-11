// /api/nyse/quotes: the NYSE scene's ticker, delayed at least 15 minutes, never real time.
// Provider 1: Massive (MASSIVE_API_KEY in the Pages environment), the licensed feed Codex wired.
// Provider 2, only when there is no key or Massive fails: Yahoo Finance's public chart endpoint, keyless. Its terms do not
//   grant redistribution; the build notes flag it as unverified for a public site. Replace with a licensed feed before
//   anyone treats this as more than a preview.
// Either way the server enforces the delay itself: it only returns a one minute bar that closed 15 or more minutes ago.
// When the session is over (or no bar is old enough) it returns the last regular session close, marked LAST CLOSE,
// with its date. Prices are never invented and never animated by the client.
// Output: { source, delayMin, generated, quotes: [{ symbol, ticker, name, venue, kind, price, prevClose, time, mode, date, series }], breadth }
// series: [[ms, close], ...] five minute samples of the delayed regular session, for the floor screens' charts.
const DELAY = 15 * 60000;
// Universe: large companies whose primary listing was NYSE when this list was written (one Nasdaq name, WMT, which moved
// in Dec 2025). The venue shown on screen is not taken from this list: it is read from the provider's exchange code on
// every request, so a listing that moved shows its real venue.
const UNIVERSE = [
  ['ICE','Intercontinental Exchange','NYSE','stock'], ['JPM','JPMorgan Chase','NYSE','stock'], ['V','Visa','NYSE','stock'],
  ['WMT','Walmart','Nasdaq','stock'], ['XOM','Exxon Mobil','NYSE','stock'], ['BAC','Bank of America','NYSE','stock'],
  ['HD','Home Depot','NYSE','stock'], ['UNH','UnitedHealth','NYSE','stock'], ['MA','Mastercard','NYSE','stock'], ['PG','Procter & Gamble','NYSE','stock'],
  ['KO','Coca-Cola','NYSE','stock'], ['DIS','Walt Disney','NYSE','stock'], ['IBM','IBM','NYSE','stock'], ['GS','Goldman Sachs','NYSE','stock'],
  ['MS','Morgan Stanley','NYSE','stock'], ['C','Citigroup','NYSE','stock'], ['WFC','Wells Fargo','NYSE','stock'], ['CVX','Chevron','NYSE','stock'],
  ['JNJ','Johnson & Johnson','NYSE','stock'], ['MRK','Merck','NYSE','stock'], ['PFE','Pfizer','NYSE','stock'], ['NKE','Nike','NYSE','stock'],
  ['MCD','McDonald\'s','NYSE','stock'], ['CAT','Caterpillar','NYSE','stock'], ['BA','Boeing','NYSE','stock'], ['GE','GE Aerospace','NYSE','stock'],
  ['T','AT&T','NYSE','stock'], ['VZ','Verizon','NYSE','stock'], ['BRK-B','Berkshire Hathaway B','NYSE','stock'], ['LLY','Eli Lilly','NYSE','stock'],
  ['ABBV','AbbVie','NYSE','stock'], ['CRM','Salesforce','NYSE','stock'], ['ORCL','Oracle','NYSE','stock'], ['UBER','Uber','NYSE','stock'],
  ['TSM','Taiwan Semiconductor ADR','NYSE','stock'], ['AXP','American Express','NYSE','stock'], ['BLK','BlackRock','NYSE','stock'],
  ['F','Ford','NYSE','stock'], ['GM','General Motors','NYSE','stock'], ['DE','Deere','NYSE','stock'], ['SPGI','S&P Global','NYSE','stock'], ['MMM','3M','NYSE','stock'],
  ['^DJI','Dow Jones Industrial Average','Index','index'], ['^GSPC','S&P 500','Index','index'], ['^IXIC','Nasdaq Composite','Index','index'], ['^NYA','NYSE Composite','Index','index']
];
const VENUE = { NYQ: 'NYSE', NMS: 'Nasdaq', NGM: 'Nasdaq', NCM: 'Nasdaq', NAS: 'Nasdaq', PCX: 'NYSE Arca', ASE: 'NYSE American' };
const nyDate = ms => new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(ms);
const nyHM = new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const inRegular = ms => { const [h, m] = nyHM.format(ms).split(':').map(Number), k = h * 60 + m; return k >= 570 && k < 960; };

async function yahoo(sym, name, venue, kind, cut) {
  const url = 'https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(sym) + '?interval=1m&range=1d';
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; nyse-scene)' }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) return null;
  const res = (await r.json())?.chart?.result?.[0];
  if (!res) return null;
  const m = res.meta, ts = res.timestamp || [], cl = res.indicators?.quote?.[0]?.close || [];
  const reg = m.currentTradingPeriod?.regular;
  const prev = Number.isFinite(m.chartPreviousClose) ? m.chartPreviousClose : m.previousClose;
  // the latest regular session bar that closed at least 15 minutes ago
  let bar = null;
  for (let i = ts.length - 1; i >= 0; i--) {
    const end = ts[i] * 1000 + 60000;
    if (!Number.isFinite(cl[i]) || end > cut) continue;
    if (reg && (ts[i] < reg.start || ts[i] >= reg.end)) continue;
    bar = { price: cl[i], time: end }; break;
  }
  const sessionOver = reg && Date.now() >= reg.end * 1000 + DELAY;
  const v = kind === 'index' ? 'Index' : (VENUE[m.exchangeName] || m.fullExchangeName || venue);
  // the intraday series the screens chart: regular session one minute closes that are 15 or more minutes old, every 5th
  const spark = [];
  for (let i = 0; i < ts.length; i++) {
    if (!Number.isFinite(cl[i]) || ts[i] * 1000 + 60000 > cut) continue;
    if (reg && (ts[i] < reg.start || ts[i] >= reg.end)) continue;
    spark.push([ts[i] * 1000, +cl[i].toFixed(4)]);
  }
  const series = spark.filter((_, i) => i % 5 === 0 || i === spark.length - 1);
  const base = { symbol: kind === 'index' ? name : sym, ticker: sym, name, venue: v, kind, prevClose: prev, series };
  if (bar && !sessionOver) return { ...base, price: bar.price, time: bar.time, mode: 'DELAYED', date: nyDate(bar.time) };
  if (sessionOver && Number.isFinite(m.regularMarketPrice)) return { ...base, price: m.regularMarketPrice, time: reg.end * 1000, mode: 'LAST CLOSE', date: nyDate(reg.end * 1000) };
  // before the open, or less than 15 minutes in: the previous session's close
  // the date of that close is read from the provider's daily bars, never assumed (weekends and holidays)
  if (Number.isFinite(prev)) {
    let date = null;
    try {
      const d = await fetch('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(sym) + '?interval=1d&range=5d', { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; nyse-scene)' }, signal: AbortSignal.timeout(6000) });
      const dr = d.ok ? (await d.json())?.chart?.result?.[0] : null, today = nyDate(Date.now());
      const days = (dr?.timestamp || []).map(t => nyDate(t * 1000)).filter(x => x < today);
      date = days.length ? days[days.length - 1] : null;
    } catch {}
    return { ...base, series: [], price: prev, prevClose: null, time: reg ? reg.start * 1000 - 1 : Date.now(), mode: 'LAST CLOSE', date };
  }
  return null;
}

async function massive(key, cut) {
  const H = { Authorization: 'Bearer ' + key };
  const map = { '^DJI': 'I:DJI', '^GSPC': 'I:SPX', '^IXIC': 'I:COMP', '^NYA': 'I:NYA' };
  const one = async (sym, path) => {
    const u = new URL('https://api.massive.com/v2/aggs/ticker/' + encodeURIComponent(sym) + '/' + path);
    u.searchParams.set('sort', 'desc'); u.searchParams.set('limit', path.indexOf('/5/minute/') > 0 ? '120' : '2');
    const r = await fetch(u, { headers: H, signal: AbortSignal.timeout(8000) });
    return r.ok ? (await r.json()).results || [] : [];
  };
  const end = Math.floor(cut / 60000) * 60000 - 1;
  const out = await Promise.all(UNIVERSE.map(async ([sym, name, venue, kind]) => {
    const ms = map[sym] || sym;
    try {
      const [bars, prev, five] = await Promise.all([one(ms, 'range/1/minute/' + (end - 59 * 60000) + '/' + end), one(ms, 'prev'), one(ms, 'range/5/minute/' + (end - 7 * 3600000) + '/' + end)]);
      const b = bars[0], p = prev[0];
      // the chart series: this session's regular hours five minute closes, each bar ended 15 or more minutes ago
      const day = b ? nyDate(b.t) : null;
      const series = day ? five.filter(x => Number.isFinite(x.c) && x.t + 300000 <= cut && nyDate(x.t) === day && inRegular(x.t)).reverse().map(x => [x.t, +x.c.toFixed(4)]) : [];
      const base = { symbol: kind === 'index' ? name : sym, ticker: sym, name, venue, kind, series };
      if (b && Number.isFinite(b.c)) return { ...base, price: b.c, prevClose: p?.c ?? null, time: b.t + 60000, mode: 'DELAYED', date: nyDate(b.t) };
      if (p && Number.isFinite(p.c)) return { ...base, price: p.c, prevClose: null, time: p.t, mode: 'LAST CLOSE', date: nyDate(p.t + 6 * 3600000) };
    } catch {}
    return null;
  }));
  return out.filter(Boolean);
}

export async function onRequestGet({ env }) {
  const cut = Date.now() - DELAY;
  let source = null, quotes = [];
  if (env.MASSIVE_API_KEY) {
    try { quotes = await massive(env.MASSIVE_API_KEY, cut); if (quotes.length) source = 'Massive (licensed, key in Pages env)'; } catch {}
  }
  if (!quotes.length) {
    const got = await Promise.all(UNIVERSE.map(u => yahoo(u[0], u[1], u[2], u[3], cut).catch(() => null)));
    quotes = got.filter(Boolean);
    if (quotes.length) source = 'Yahoo Finance chart endpoint (public, licence unverified)';
  }
  const body = { source, delayMin: 15, generated: Date.now(), quotes, breadth: null };
  return Response.json(body, { status: quotes.length ? 200 : 503, headers: { 'Cache-Control': 'public, max-age=60' } });
}
