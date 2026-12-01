/* HABER — crypto / macro news module (shared 1:1 by MERMER TERMİNAL, MERMER PRO and MERMER 6).
   READ-ONLY and SIGNAL-ONLY: it fetches public news with GET, tags it (actor / topic), shows what BTC and the app's coins did 15dk / 1sa / 4sa AFTER each item,
   lists the upcoming macro calendar, and keeps a forward log on this device. It never places or triggers an order, never touches wallets, keys or the MEME auto-buyer,
   and it exports no function another module could call to do so. Every impact label is "kanıtlanmadı" unless tools/study.js measured it (haber-data.js → HABER_DATA.evid).
   Sources (all keyless, GET): Binance announcements (CORS *), RSS feeds read through api.rss2json.com (CoinDesk, Cointelegraph, Decrypt, The Block, Fed press releases,
   Trump's Truth Social archive trumpstruth.org, Elon Musk via a nitter mirror), GDELT article search (CORS *), Binance USDⓈ-M klines for the price reaction.
   Translation: titles are shown in Turkish by default (translate.googleapis.com gtx, fallback api.mymemory.translated.net — keyless GET, no key anywhere), cached per item in <prefix>haber.tr, batched + rate-limited; tagging/impact always read the ORIGINAL text.
   Storage: <prefix>haber.* only (the host app chooses the prefix: neon. / (mpro: via its namespace shim) / m6:). */
"use strict";
(function (root, f){ const M = f(); if (typeof module === "object" && module.exports) module.exports = M; else root.HABER = M; })(typeof self !== "undefined" ? self : this, function (){
const D = (typeof HABER_DATA !== "undefined" ? HABER_DATA : (typeof require === "function" ? (() => { try { return require("./haber-data.js"); } catch(e){ return null; } })() : null)) || { cal: [], evid: {}, built: "" };
const R2J = "https://api.rss2json.com/v1/api.json?rss_url=", BN = "https://www.binance.com/bapi/composite/v1/public/cms/article/list/query", GD = "https://api.gdeltproject.org/api/v2/doc/doc", FA = "https://fapi.binance.com", TG = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=tr&dt=t&q=", TM = "https://api.mymemory.translated.net/get?langpair=en|tr&q=";
const FEEDS = [
  { id: "cd", name: "CoinDesk", url: "https://www.coindesk.com/arc/outboundfeeds/rss/" },
  { id: "ct", name: "Cointelegraph", url: "https://cointelegraph.com/rss" },
  { id: "dc", name: "Decrypt", url: "https://decrypt.co/feed" },
  { id: "tb", name: "The Block", url: "https://www.theblock.co/rss.xml" },
  { id: "fed", name: "Fed", url: "https://www.federalreserve.gov/feeds/press_all.xml", actor: "FED" },
  { id: "tr", name: "Trump (Truth Social arşivi)", url: "https://www.trumpstruth.org/feed", actor: "TRUMP", filter: true },
  { id: "el", name: "Elon Musk (X, ayna)", url: "https://nitter.net/elonmusk/rss", actor: "ELON", filter: true } ];
const H5 = 300000, HZ = [["15dk", 900000], ["1sa", 3600000], ["4sa", 14400000]];
const fin = x => typeof x === "number" && isFinite(x);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = u => /^https?:\/\/[^\s"'<>]+$/i.test(u || "") ? u : "";
const plain = s => String(s || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
/* ---------- tagging ---------- */
const RX = {
  TRUMP: /\btrump\b|truth social|white house|\bpotus\b/i, ELON: /\belon\b|\bmusk\b|\bdoge\b(?!coin)|spacex|\bxai\b|\bgrok\b/i,
  FED: /federal reserve|\bthe fed\b|\bfed\b(?!eral)|\bfomc\b|powell|jerome|rate (?:cut|hike|decision)|interest rates?|\brates?\b.*\b(?:fed|cut|hike)\b|treasury yield|balance sheet|quantitative/i,
  MAKRO: /\bcpi\b|inflation|\bnfp\b|payrolls?|jobs report|unemployment|\bgdp\b|\bpce\b|\bppi\b|recession|tariffs?|trade war|duties|dollar index|\bdxy\b|shutdown|debt ceiling/i,
  REG: /\bsec\b|\bcftc\b|regulat|lawsuit|\bsues?\b|\bsued\b|\bban(?:s|ned)?\b|clarity act|genius act|market structure bill|stablecoin (?:bill|act|law)|senate|congress|\bdoj\b|indict|subpoena|enforcement|license/i,
  ETF: /\betfs?\b|blackrock|ishares|grayscale|fidelity|spot (?:bitcoin|ether|solana|xrp)|inflows?|outflows?/i,
  LIST: /will list|new listing|will add .* (?:on|to) .*spot|launch(?:es)? .* perpetual|seed tag|binance alpha|pre-?market/i, DELIST: /delist|will remove|removal of|monitoring tag|cease support/i,
  HACK: /\bhack(?:s|ed)?\b|exploit|drain(?:ed)?|stolen|breach|rug ?pull|\bscam\b|phishing|depeg/i };
const TAGL = { TRUMP: "TRUMP", ELON: "ELON", FED: "FED", MAKRO: "MAKRO", REG: "REGÜLASYON", ETF: "ETF", LIST: "LİSTE", DELIST: "DELİST", HACK: "HACK" };
const TOP_TRUMP = { CRYPTO: /bitcoin|\bbtc\b|crypto|digital asset|stablecoin|blockchain|strategic (?:bitcoin )?reserve|coinbase|binance|\bsec\b/i,
  TARIFE: /tariff|trade deal|trade war|duties|\bchina\b|\bxi\b|reciprocal|import tax|sanction/i, FED: /\bfed\b|federal reserve|powell|interest rate|\brates?\b|inflation|\bcpi\b|treasury|stock market|\bdow\b|nasdaq|s&p|\bdollar\b|economy/i };
const TOP_ELON = /bitcoin|\bbtc\b|crypto|\bdoge\b|dogecoin|\bx money\b|\bfed\b|inflation|tariff|stock|market|\bsec\b|treasury|tesla|spacex/i;
function tagText(text, actorHint){
  const t = String(text || ""), tags = []; for (const k of Object.keys(RX)) if (RX[k].test(t)) tags.push(k);
  if (actorHint && !tags.includes(actorHint)) tags.unshift(actorHint);
  let cls = null, rel = true;
  if (actorHint === "TRUMP"){ const tp = Object.keys(TOP_TRUMP).filter(k => TOP_TRUMP[k].test(t)); rel = tp.length > 0; cls = tp.length ? "TRUMP_" + (tp.includes("CRYPTO") ? "CRYPTO" : tp[0]) : null; }
  else if (actorHint === "ELON"){ rel = TOP_ELON.test(t); cls = rel ? "ELON" : null; }
  else cls = tags.includes("FED") ? "FED_NEWS" : null;
  return { tags, cls, rel }; }
const RULES = [ /* named coin mentions: SYMBOL → regex */ ["BTC", /\bbitcoin\b|\bbtc\b/i], ["ETH", /\bether(?:eum)?\b|\beth\b/i], ["SOL", /\bsolana\b|\bsol\b/i], ["XRP", /\bxrp\b|\bripple\b/i], ["DOGE", /\bdogecoin\b|\bdoge\b/i], ["BNB", /\bbnb\b|\bbinance coin\b/i] ];
function coinsIn(text, coins){
  const t = String(text || ""), out = new Set(); for (const [s, rx] of RULES) if (rx.test(t)) out.add(s);
  for (const c of coins || []){ const C = String(c).toUpperCase(); if (C.length >= 2 && new RegExp("(^|[^A-Za-z0-9])\\$?" + C.replace(/[^A-Z0-9]/g, "") + "(?![A-Za-z0-9])", "i").test(t) && !/^(?:AI|A|IT|ON|ME|ALL|FOR|NOW|ONE|CAT|OP|PEPE0)$/.test(C)) out.add(C); }
  return [...out]; }
/* ---------- parsers (pure) ---------- */
const ts = s => { if (!s) return NaN; if (typeof s === "number") return s; const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):(\d\d)(?:\.\d+)?(Z|[+-]\d\d:?\d\d)?$/.exec(String(s).trim()); if (m){ const z = m[7]; return z && z !== "Z" ? Date.parse(m[1] + "-" + m[2] + "-" + m[3] + "T" + m[4] + ":" + m[5] + ":" + m[6] + z) : Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]); } return Date.parse(s); };
function parseRss(j, feed){
  if (!j || j.status !== "ok" || !Array.isArray(j.items)) return [];
  return j.items.map(x => { const title = plain(x.title), body = plain(x.description || x.content || ""), text = feed.actor === "TRUMP" || feed.actor === "ELON" ? (/^(image|video) post from/i.test(title) ? body || title : title.length < 24 && body ? body : title + " " + body) : title;
    const t = ts(x.pubDate); return { id: feed.id + ":" + (x.guid || x.link || title).toString().slice(-80), src: feed.name, sid: feed.id, t, title: text.slice(0, 280), link: safeUrl(x.link), actor: feed.actor || null, filter: !!feed.filter }; }).filter(x => fin(x.t) && x.title);
}
function parseBinance(j, catName){
  const cs = j && j.data && j.data.catalogs, out = []; for (const c of cs || []) for (const a of c.articles || []) if (fin(a.releaseDate)) out.push({ id: "bn:" + a.code, src: "Binance duyuru", sid: "bn", t: a.releaseDate, title: plain(a.title).slice(0, 280), link: safeUrl("https://www.binance.com/en/support/announcement/" + a.code), actor: null, filter: false });
  return out; }
function parseGdelt(j){
  const out = []; for (const a of (j && j.articles) || []){ const m = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/.exec(a.seendate || ""); if (!m) continue;
    out.push({ id: "gd:" + String(a.url).slice(-80), src: "GDELT · " + (a.domain || ""), sid: "gd", t: Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]), title: plain(a.title).slice(0, 280), link: safeUrl(a.url), actor: null, filter: false }); }
  return out; }
const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().slice(0, 70);
function merge(lists){
  const seen = new Set(), seenT = new Set(), out = [];
  for (const it of [].concat(...lists).sort((a, b) => b.t - a.t)){ const k = norm(it.title); if (seen.has(it.id) || (k && seenT.has(k))) continue; seen.add(it.id); if (k) seenT.add(k); out.push(it); }
  return out; }
function enrich(it, coins){
  const tg = tagText(it.title, it.actor), cn = coinsIn(it.title, coins), tags = tg.tags.slice();
  return Object.assign({}, it, { link: safeUrl(it.link), tags, cls: tg.cls, rel: it.filter ? tg.rel : true, coins: cn }); }
/* ---------- price reaction (pure, causal: uses ONLY bars at/after the item and only CLOSED bars) ----------
   k = [[openTime, o, h, l, c], …] 5-minute bars. p0 = OPEN of the first bar that starts at/after the item time (≤5 dk gecikme — gerçekçi giriş).
   p(h) = CLOSE of the bar that ends at p0time + h. Returns null while that bar is not closed yet (never reads the future, never extrapolates). */
function reaction(k, t, now){
  if (!k || !k.length || !fin(t)) return null; const T0 = Math.ceil(t / H5) * H5; let i = -1;
  for (let a = 0, b = k.length - 1; a <= b;){ const m = (a + b) >> 1; if (k[m][0] >= T0){ i = m; b = m - 1; } else a = m + 1; }
  if (i < 0 || k[i][0] !== T0) return null; const p0 = k[i][1], o = { p0, at: T0 };
  for (const [n, h] of HZ){ const j = i + h / H5 - 1; if (j < k.length && k[j][0] + H5 <= now && k[j][0] === T0 + h - H5) o[n] = k[j][4] / p0 - 1; else o[n] = null; }
  return o; }
/* ---------- calendar ---------- */
function etOffsetMin(y, m, d, hh, mm){ /* America/New_York UTC offset (minutes) at that wall-clock moment, DST-correct via Intl */
  const guess = Date.UTC(y, m - 1, d, hh, mm); let off = -300;
  for (let n = 0; n < 2; n++){ const s = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(guess - off * 60000)).reduce((a, p) => (a[p.type] = p.value, a), {});
    off = Math.round((Date.UTC(+s.year, +s.month - 1, +s.day, +s.hour, +s.minute) - (guess - off * 60000)) / 60000); }
  return off; }
function etToUtc(date, time){ const [y, m, d] = date.split("-").map(Number); let [hh, mm] = String(time).split(" ")[0].split(":").map(Number); if (/PM/.test(time) && hh < 12) hh += 12;
  return Date.UTC(y, m - 1, d, hh, mm) - etOffsetMin(y, m, d, hh, mm) * 60000; }
const CL = { FOMC: "Fed faiz kararı (FOMC)", CPI: "Enflasyon (CPI)", NFP: "İstihdam (NFP)" };
const SRCN = { "r:cd": "CoinDesk", "r:ct": "Cointelegraph", "r:dc": "Decrypt", "r:tb": "The Block", "r:fed": "Fed basın bildirileri", "r:tr": "Trump (Truth Social arşivi)", "r:el": "Elon Musk (X aynası)", "bn:48": "Binance · yeni listeleme", "bn:161": "Binance · delist", "bn:49": "Binance · haberler", gdelt: "GDELT haber araması" };
/* ---------- translation helpers (pure) ---------- */
const trSig = t => norm(t).slice(0, 40);
function looksTurkish(t){ const m = String(t || "").match(/[ğışİ]/g); return !!m && m.length >= 2 || /(?:^| )(?:ve|bir|için|ile|bu)(?: |$)/i.test(t || "") && /[çğıöşü]/i.test(t || ""); }
function parseGoogle(j, n){ /* gtx: [[[tr, orig, …], …], …]; one text per input line */
  if (!Array.isArray(j) || !Array.isArray(j[0])) throw new Error("çeviri yanıtı geçersiz"); const full = j[0].map(x => (x && typeof x[0] === "string" ? x[0] : "")).join(""); const parts = full.replace(/\n+$/, "").split("\n");
  if (n === 1) return [parts.join(" ").trim()]; if (parts.length !== n) throw new Error("satır sayısı uyuşmadı"); return parts.map(x => x.trim()); }
function parseMyMemory(j){ const st = String(j && j.responseStatus), t = j && j.responseData && j.responseData.translatedText;
  if (st !== "200" || typeof t !== "string" || !t || j.quotaFinished || /MYMEMORY WARNING|INVALID|PLEASE SELECT|QUERY LENGTH/i.test(t)) throw new Error("MyMemory reddetti"); return plain(t); }
const trOk = (o, t) => typeof t === "string" && t.length > 0 && !/<\/?(?:html|body|div)/i.test(t) && t.length <= o.length * 3 + 60;
function upcoming(cal, now, n){ return (cal || []).map(e => Object.assign({}, e, { at: etToUtc(e.d, e.t), label: CL[e.k] || e.k })).filter(e => e.at >= now - 3600000).sort((a, b) => a.at - b.at).slice(0, n || 6); }
function pastEvents(cal, now){ return (cal || []).map(e => Object.assign({}, e, { at: etToUtc(e.d, e.t), label: CL[e.k] || e.k })).filter(e => e.at < now && e.at > now - 3 * 864e5).sort((a, b) => b.at - a.at); }
function calStale(cal, now){ const last = Math.max(0, ...(cal || []).map(e => etToUtc(e.d, e.t))); return last < now + 30 * 864e5; }
/* ---------- impact label: from measured evidence only ---------- */
function impact(cls, ev){
  const e = ev && cls && ev[cls]; if (!e) return { txt: "etki: kanıtlanmadı", kind: "no" };
  const parts = []; if (e.volPass) parts.push("oynaklık ↑ ×" + e.volx.toFixed(2) + " (1sa, ölçüldü)"); if (e.dirPass) parts.push("yön: " + e.dirPass); else parts.push("yön: kanıtlanmadı");
  return { txt: parts.join(" · "), kind: e.volPass ? "vol" : "no" }; }
/* ---------- engine (fetch injected → testable) ---------- */
function create(o){
  const fx = o.fetch || (typeof fetch === "function" ? (u => fetch(u, { method: "GET", cache: "no-store", credentials: "omit" })) : null), now = o.now || (() => Date.now()), P = (o.prefix || "") + "haber.";
  const st = o.storage || { getItem(){ return null; }, setItem(){} }, ld = (k, d) => { try { const v = JSON.parse(st.getItem(P + k)); return v == null ? d : v; } catch(e){ return d; } }, sv = (k, v) => { try { st.setItem(P + k, JSON.stringify(v)); } catch(e){} };
  const S = { items: ld("cache", { at: 0, items: [] }).items || [], at: ld("cache", { at: 0 }).at || 0, srcState: {}, k: {}, loading: false, cfg: Object.assign({ f: "all" }, ld("cfg", {})), log: ld("flog", []), hidden: 0, tr: ld("tr", {}), trFail: {}, trBusy: false, gCool: 0, en: new Set() };
  const sleep = o.sleep || (ms => new Promise(r => setTimeout(r, ms)));
  const coins = () => { let c = []; try { c = (o.coins ? o.coins() : []) || []; } catch(e){} return [...new Set(["BTC", ...c.map(x => String(x).toUpperCase().replace(/USDT$/, ""))])].filter(x => /^[A-Z0-9]{2,15}$/.test(x)).slice(0, 8); };
  const gj = async (u, ms) => { let tm; try { const r = await Promise.race([fx(u), new Promise((_, rej) => { tm = setTimeout(() => rej(new Error("zaman aşımı")), ms || 20000); })]); if (!r.ok) throw new Error("HTTP " + r.status); return await r.json(); } finally { clearTimeout(tm); } };
  async function pull(){
    const jobs = FEEDS.map(fd => ["r:" + fd.id, async () => parseRss(await gj(R2J + encodeURIComponent(fd.url)), fd)])
      .concat([["bn:48", async () => parseBinance(await gj(BN + "?type=1&pageNo=1&pageSize=15&catalogId=48"))], ["bn:161", async () => parseBinance(await gj(BN + "?type=1&pageNo=1&pageSize=10&catalogId=161"))], ["bn:49", async () => parseBinance(await gj(BN + "?type=1&pageNo=1&pageSize=15&catalogId=49"))],
        ["gdelt", async () => parseGdelt(await gj(GD + "?query=" + encodeURIComponent("(trump OR musk OR \"federal reserve\" OR powell OR sec) (bitcoin OR crypto OR cryptocurrency)") + "&mode=artlist&sort=datedesc&maxrecords=25&timespan=1d&format=json", 7000))]]);
    const res = await Promise.all(jobs.map(async ([k, fn]) => { try { const v = await fn(); S.srcState[k] = { ok: true, n: v.length }; return v; } catch(e){ S.srcState[k] = { ok: false, err: String((e && e.message) || e).slice(0, 60) }; return []; } }));
    return res; }
  async function klines(sym){
    try { const r = await gj(FA + "/fapi/v1/klines?symbol=" + sym + "USDT&interval=5m&limit=1000"); if (Array.isArray(r)) S.k[sym] = r.map(x => [+x[0], +x[1], +x[2], +x[3], +x[4]]); } catch(e){ S.k[sym] = S.k[sym] || null; } }
  async function refresh(force){
    if (S.loading) return S; if (!force && now() - S.at < 240000 && S.items.length) return S; S.loading = true;
    try { const lists = await pull(), all = merge(lists).filter(x => x.t <= now() + 120000); const okAny = Object.values(S.srcState).some(v => v.ok);
      if (okAny){ S.items = all.slice(0, 400).map(x => ({ id: x.id, src: x.src, sid: x.sid, t: x.t, title: x.title, link: x.link, actor: x.actor, filter: x.filter })); S.at = now(); sv("cache", { at: S.at, items: S.items }); }
      const cs = coins(); await Promise.all(cs.map(klines)); resolveLog(); }
    finally { S.loading = false; }
    return S; }
  function view(){
    const cs = coins(), items = S.items.map(x => enrich(x, cs)); S.hidden = items.filter(x => !x.rel).length; const vis = items.filter(x => x.rel), f = S.cfg.f;
    const keep = x => f === "all" || (f === "mine" ? x.coins.length > 0 && x.coins.some(c => cs.includes(c)) : x.tags.includes(f));
    return vis.filter(keep).slice(0, 80).map(x => { const rx = { BTC: reaction(S.k.BTC, x.t, now()) }; for (const c of x.coins) if (c !== "BTC" && S.k[c]) rx[c] = reaction(S.k[c], x.t, now()); const tr = trOf(x), tk = looksTurkish(x.title) ? "tr" : tr ? "ok" : S.trFail[x.id] && now() - S.trFail[x.id] < 600000 ? "fail" : "pending"; return Object.assign(x, { rx, imp: impact(x.cls, D.evid), tr, trs: tk }); }); }
  const trOf = it => { const c = S.tr[it.id]; return c && c.o === trSig(it.title) ? c.t : null; };
  const needTr = it => !looksTurkish(it.title) && !trOf(it) && !(S.trFail[it.id] && now() - S.trFail[it.id] < 600000);
  function trSave(){ const ks = Object.keys(S.tr); if (ks.length > 700){ ks.sort((a, b) => (S.tr[a].at || 0) - (S.tr[b].at || 0)); for (const k of ks.slice(0, ks.length - 700)) delete S.tr[k]; } sv("tr", S.tr); }
  async function gTranslate(texts){ const j = await gj(TG + encodeURIComponent(texts.join("\n")), 12000); const r = parseGoogle(j, texts.length); if (!r.every((t, i) => trOk(texts[i], t))) throw new Error("çeviri boş/geçersiz"); return r; }
  async function mTranslate(text){ const j = await gj(TM + encodeURIComponent(text.slice(0, 480)), 12000), t = parseMyMemory(j); if (!trOk(text, t)) throw new Error("çeviri geçersiz"); return t; }
  /* translate the newest untranslated items: Google in batches (≤8 items / ≤1400 chars, 900 ms apart), MyMemory one by one (450 ms apart) as fallback; cached forever per item; failures are remembered 10 min */
  async function translate(onStep){
    if (S.trBusy) return 0; S.trBusy = true; let done = 0;
    try { const cs = coins(), todo = S.items.slice(0, 80).filter(x => enrich(x, cs).rel && needTr(x)).slice(0, 48), batches = []; let cur = [], len = 0;
      for (const it of todo){ if (cur.length >= 8 || len + it.title.length > 1400){ batches.push(cur); cur = []; len = 0; } cur.push(it); len += it.title.length; } if (cur.length) batches.push(cur);
      for (let b = 0; b < batches.length; b++){ const items = batches[b], texts = items.map(x => x.title); let out = null, src = "g";
        if (now() >= S.gCool){ try { out = await gTranslate(texts); } catch(e){ if (items.length > 1 && /satır sayısı/.test(String((e && e.message) || ""))){ try { out = []; for (const t of texts){ out.push((await gTranslate([t]))[0]); await sleep(400); } } catch(e2){ out = null; S.gCool = now() + 600000; } } else S.gCool = now() + 600000; } }
        if (!out){ src = "m"; out = []; for (const t of texts){ try { out.push(await mTranslate(t)); } catch(e){ out.push(null); } await sleep(450); } }
        items.forEach((it, i) => { if (out[i]){ S.tr[it.id] = { o: trSig(it.title), t: out[i], s: src, at: now() }; done++; } else S.trFail[it.id] = now(); });
        trSave(); if (onStep) try { onStep(); } catch(e){} if (b < batches.length - 1) await sleep(900); } }
    finally { S.trBusy = false; }
    return done; }
  function toggleEn(id){ if (S.en.has(id)) S.en.delete(id); else S.en.add(id); }
  function resolveLog(){ /* forward log: remember each classified item once; fill BTC reaction when the bars are closed. Local only. */
    const cs = coins(), byId = new Map(S.log.map(e => [e.id, e])); let ch = false;
    for (const x of S.items.map(y => enrich(y, cs))){ if (!x.rel || !x.cls && !x.tags.some(t => ["TRUMP", "ELON", "FED", "MAKRO", "REG", "ETF", "LIST", "HACK"].includes(t))) continue; if (x.t < now() - 3 * 864e5) continue;
      if (!byId.has(x.id)){ const e = { id: x.id, t: x.t, cls: x.cls || x.tags[0], tags: x.tags.slice(0, 4), b: {} }; S.log.push(e); byId.set(x.id, e); ch = true; }
      const e = byId.get(x.id), r = reaction(S.k.BTC, x.t, now()); if (r) for (const [n] of HZ) if (fin(r[n]) && e.b[n] == null){ e.b[n] = r[n]; ch = true; } }
    if (S.log.length > 600) S.log = S.log.slice(-600), ch = true; if (ch) sv("flog", S.log); }
  function logStats(){ const g = {}; for (const e of S.log){ const k = e.cls; const a = g[k] = g[k] || { n: 0, r: 0, abs: 0, s: 0 }; a.n++; if (fin(e.b["1sa"])){ a.r++; a.abs += Math.abs(e.b["1sa"]); a.s += e.b["1sa"]; } } return Object.keys(g).map(k => ({ cls: k, n: g[k].n, resolved: g[k].r, absMean: g[k].r ? g[k].abs / g[k].r : null, mean: g[k].r ? g[k].s / g[k].r : null })).sort((a, b) => b.n - a.n); }
  function setFilter(v){ S.cfg.f = v; sv("cfg", S.cfg); }
  return { S, refresh, view, setFilter, translate, toggleEn, coins, logStats, resolveLog, upcoming: () => upcoming(D.cal, now(), 6), past: () => pastEvents(D.cal, now()), stale: () => calStale(D.cal, now()) };
}
/* ---------- UI (only when a DOM exists) ---------- */
const FILT = [["all", "Hepsi"], ["mine", "Coinlerim"], ["TRUMP", "Trump"], ["ELON", "Elon"], ["FED", "Fed"], ["MAKRO", "Makro"], ["REG", "Düzenleme"], ["ETF", "ETF"], ["LIST", "Borsa"], ["HACK", "Hack"]];
const pct = v => !fin(v) ? "…" : (v >= 0 ? "+" : "") + (v * 100).toFixed(2) + "%", cl = v => !fin(v) ? "hb-w" : v >= 0 ? "hb-up" : "hb-dn";
const tB = (t, o) => new Date(t).toLocaleString("tr-TR", Object.assign({ timeZone: "Europe/Berlin" }, o || { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }));
function ago(t, n){ const m = Math.max(0, Math.round((n - t) / 60000)); return m < 60 ? m + " dk" : m < 1440 ? Math.round(m / 60) + " sa" : Math.round(m / 1440) + " g"; }
function left(t, n){ const m = Math.round((t - n) / 60000); if (m < 0) return "az önce"; if (m < 60) return m + " dk sonra"; if (m < 2880) return Math.round(m / 60) + " sa sonra"; return Math.round(m / 1440) + " gün sonra"; }
function html(E, n){
  const v = E.view(), up = E.upcoming(), past = E.past(), ev = D.evid || {}, ls = E.logStats(), S = E.S, cs = E.coins();
  const src = Object.entries(S.srcState), okn = src.filter(([, s]) => s.ok).length;
  let h = '<div class="hb-top"><b>HABER</b><span class="hb-sub">sinyal · emir yok · etki kanıtlanana kadar “kanıtlanmadı”</span><button type="button" class="hb-btn" data-hb="refresh">' + (S.loading ? "yükleniyor…" : "yenile") + "</button></div>";
  h += '<div class="hb-chips">' + FILT.map(([k, l]) => '<button type="button" class="hb-chip' + (S.cfg.f === k ? " on" : "") + '" data-hb-f="' + k + '">' + esc(l) + "</button>").join("") + "</div>";
  h += '<div class="hb-cal"><div class="hb-h">Yaklaşan makro takvim <small>(Berlin saati · resmî Fed/BLS takvimi)</small></div>' + (up.length ? up.map(e => '<div class="hb-row"><span class="hb-tag hb-t-' + e.k + '">' + esc(e.k) + "</span><span>" + esc(e.label) + " <small class=\"hb-w\">" + esc(impact(e.k, ev).txt) + '</small></span><span class="hb-r">' + esc(tB(e.at)) + " · " + esc(left(e.at, n)) + "</span></div>").join("") : '<div class="hb-w">takvim boş</div>') + (E.stale() ? '<div class="hb-warn">Takvim verisi sona yaklaşıyor/bitti — güncel sürüme geç.</div>' : "") + "</div>";
  if (past.length) h += '<div class="hb-cal"><div class="hb-h">Son 3 gün makro</div>' + past.map(e => { const r = reaction(S.k.BTC, e.at, n) || {}; return '<div class="hb-row"><span class="hb-tag hb-t-' + e.k + '">' + esc(e.k) + "</span><span>" + esc(e.label) + " · " + esc(tB(e.at)) + '</span><span class="hb-r">BTC ' + HZ.map(([k]) => k + " <i class=\"" + cl(r[k]) + '">' + pct(r[k]) + "</i>").join(" ") + "</span></div>"; }).join("") + "</div>";
  h += '<div class="hb-list">' + (v.length ? v.map(x => {
    const rr = Object.entries(x.rx).filter(([, r]) => r);
    return '<div class="hb-it"><div class="hb-meta"><span>' + esc(tB(x.t)) + " · " + esc(ago(x.t, n)) + " önce</span><span>" + esc(x.src) + "</span></div>" +
      '<div class="hb-ttl">' + (x.link ? '<a href="' + esc(x.link) + '" target="_blank" rel="noopener noreferrer">' + esc(x.trs === "ok" ? x.tr : x.title) + "</a>" : esc(x.trs === "ok" ? x.tr : x.title)) + "</div>" + (x.trs === "ok" ? '<div class="hb-trl"><button type="button" class="hb-en' + (S.en.has(x.id) ? " on" : "") + '" data-hb-en="' + esc(x.id) + '" title="Orijinal (İngilizce) metni göster">EN</button>' + (S.en.has(x.id) ? '<span class="hb-orig">' + esc(x.title) + "</span>" : "") + "</div>" : x.trs === "fail" ? '<div class="hb-trl"><span class="hb-nt">çeviri yok</span></div>' : x.trs === "pending" ? '<div class="hb-trl"><span class="hb-nt">çevriliyor…</span></div>' : "") +
      '<div class="hb-tags">' + x.tags.map(t => '<span class="hb-tag hb-t-' + esc(t) + '">' + esc(TAGL[t] || t) + "</span>").join("") + x.coins.map(c => '<span class="hb-tag hb-coin' + (cs.includes(c) ? " mine" : "") + '">' + esc(c) + "</span>").join("") + '<span class="hb-tag hb-imp hb-i-' + x.imp.kind + '">' + esc(x.imp.txt) + "</span></div>" +
      (rr.length ? rr.map(([c, r]) => '<div class="hb-rx"><b>' + esc(c) + "</b>" + HZ.map(([k]) => " " + k + ' <i class="' + cl(r[k]) + '">' + pct(r[k]) + "</i>").join("") + "</div>").join("") : '<div class="hb-rx hb-w">fiyat tepkisi: veri yok / henüz bekliyor</div>') + "</div>"; }).join("") : '<div class="hb-w hb-empty">' + (S.loading ? "yükleniyor…" : S.items.length ? "bu filtrede haber yok" : "haber alınamadı — kaynaklar kapalı olabilir; “yenile”") + "</div>") + "</div>";
  if (S.hidden) h += '<div class="hb-w hb-note">' + S.hidden + " Trump/Elon gönderisi piyasayla ilgisiz olduğu için gizlendi.</div>";
  h += '<details class="hb-det"><summary>Kaynak durumu · ' + okn + "/" + src.length + " açık</summary>" + src.map(([k, s]) => '<div class="hb-row"><span>' + esc(SRCN[k] || k) + '</span><span class="hb-r ' + (s.ok ? "hb-up" : "hb-dn") + '">' + (s.ok ? s.n + " haber" : esc(s.err)) + "</span></div>").join("") + '<div class="hb-w">Trump/Elon: üçüncü taraf arşiv/ayna; API anahtarı yok, kesinti olabilir. Başlıklar otomatik Türkçeye çevrilir (Google/MyMemory, anahtarsız); etiketler ve etki orijinal İngilizce metinden çıkar. Fiyat: Binance USDⓈ-M 5dk mumlar (giriş = haberden sonraki ilk mumun açılışı).</div></details>';
  const evk = Object.keys(ev);
  h += '<details class="hb-det"><summary>Olay çalışması (geçmiş ölçüm) · ' + evk.length + " sınıf</summary>" + (evk.length ? '<table class="hb-tb"><tr><th>sınıf</th><th>n</th><th>1sa oynaklık</th><th>yön</th></tr>' + evk.map(k => { const e = ev[k]; return "<tr><td>" + esc(e.name || k) + "</td><td>" + e.n + "</td><td>" + (e.volx ? "×" + e.volx.toFixed(2) + " " + (e.volPass ? "✓ kanıtlandı" : "kanıtlanmadı") : "—") + "</td><td>" + esc(e.dirPass || "kanıtlanmadı") + "</td></tr>"; }).join("") + "</table>" : "") + '<div class="hb-w">Ölçülemeyenler (geçmiş verisi yok): ' + esc((D.untested || []).join(", ") || "—") + ". Metot: docs/HABER_EVENT_STUDY.md · veri tarihi " + esc(D.built) + ".</div></details>";
  h += '<details class="hb-det"><summary>Bu cihazın ileri kaydı · ' + S.log.length + " olay</summary>" + (ls.length ? ls.map(x => '<div class="hb-row"><span>' + esc(x.cls) + '</span><span class="hb-r">n ' + x.n + " · çözülen " + x.resolved + (x.absMean != null ? " · ort |1sa| " + (x.absMean * 100).toFixed(2) + "%" : "") + "</span></div>").join("") : '<div class="hb-w">henüz kayıt yok</div>') + '<div class="hb-w">Haberler görüldükçe kaydedilir, BTC tepkisi mumlar kapanınca eklenir. Sadece bu cihazda.</div></details>';
  return h; }
function mount(el, o){
  if (!el || typeof document === "undefined") return null; const E = create(o || {}); let timer = null, busy = false;
  const paint = () => { el.innerHTML = html(E, (o && o.now ? o.now() : Date.now())); };
  const go = async force => { if (busy) return; busy = true; paint(); try { await E.refresh(force); } catch(e){} busy = false; paint(); (async () => { for (let i = 0, n = 1; i < 3 && n > 0; i++) n = await E.translate(paint); paint(); })().catch(() => {}); };
  el.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-hb],[data-hb-f],[data-hb-en]"); if (!b) return; if (b.dataset.hb === "refresh") go(true); else if (b.dataset.hbF){ E.setFilter(b.dataset.hbF); paint(); } else if (b.dataset.hbEn !== undefined){ E.toggleEn(b.dataset.hbEn); paint(); } });
  const vis = () => !!(el.offsetParent || el.getClientRects().length);
  const tick = () => { if (typeof document !== "undefined" && !document.hidden && vis()) go(false); };
  paint(); setTimeout(tick, 300); timer = setInterval(tick, 300000); document.addEventListener("visibilitychange", tick);
  return { E, paint, refresh: go, stop(){ clearInterval(timer); } }; }
return { create, mount, html, looksTurkish, parseGoogle, parseMyMemory, tagText, coinsIn, parseRss, parseBinance, parseGdelt, merge, enrich, reaction, etToUtc, upcoming, pastEvents, calStale, impact, FEEDS, HZ, TAGL, safeUrl, plain, data: D };
});
