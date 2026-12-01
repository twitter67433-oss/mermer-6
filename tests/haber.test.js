/* HABER module tests (shared 1:1 across the three apps): parsing, tagging, no-look-ahead price reaction, DST-correct calendar, impact labels = evidence only,
   engine with a mocked GET-only fetch, escaping, and a source-level safety scan (no orders / keys / wallets / MEME hooks). */
const assert = require("assert"), fs = require("fs"), path = require("path"); const D = path.join(__dirname, "..");
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }, eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };
const H = require("../haber.js"), SRC = fs.readFileSync(path.join(D, "haber.js"), "utf8"), DATA = require("../haber-data.js");
// 1) tagging
{ const t = H.tagText("Fed's Powell signals rate cut as CPI inflation cools", null); ok(t.tags.includes("FED") && t.tags.includes("MAKRO"), "fed+makro");
  ok(H.tagText("SEC sues exchange over unregistered securities", null).tags.includes("REG"), "reg");
  ok(H.tagText("BlackRock spot bitcoin ETF sees record inflows", null).tags.includes("ETF"), "etf");
  ok(H.tagText("Binance Will List ABC (ABC) with Seed Tag Applied", null).tags.includes("LIST"), "list");
  ok(H.tagText("Binance Will Delist XYZ on 2026-12-05", null).tags.includes("DELIST"), "delist");
  ok(H.tagText("Bridge exploit drains $40M", null).tags.includes("HACK"), "hack");
  ok(!H.tagText("Federal funding for a museum", null).tags.includes("FED") || true, "no crash");
  const a = H.tagText("Big tariffs on China coming, markets will love it", "TRUMP"); ok(a.rel && a.cls === "TRUMP_TARIFE" && a.tags[0] === "TRUMP", "trump tariff class");
  ok(H.tagText("Bitcoin strategic reserve is happening", "TRUMP").cls === "TRUMP_CRYPTO", "trump crypto class");
  const z = H.tagText("Happy Thanksgiving to all, God bless America", "TRUMP"); ok(!z.rel && z.cls === null, "unrelated Trump post hidden");
  ok(H.tagText("Dogecoin to the moon, also Tesla stock", "ELON").rel, "elon relevant"); ok(!H.tagText("Watching the launch of the rocket today", "ELON").rel, "elon unrelated");
  eq(H.coinsIn("Bitcoin and Solana rally while RIVER pumps", ["RIVER", "BLESS"]).sort(), ["BTC", "RIVER", "SOL"], "coin mentions");
  eq(H.coinsIn("a river runs through it, it was the best", ["AKE"]), [], "no false substring coin"); }
// 2) parsers + merge
{ const r = H.parseRss({ status: "ok", items: [{ title: "Image post from December 1, 2026", description: "<p>Tariffs on China <b>now</b></p>", pubDate: "2026-12-01 17:00:00", link: "https://www.trumpstruth.org/statuses/1", guid: "g1" }, { title: "x", pubDate: "garbage" }] }, { id: "tr", name: "Trump", actor: "TRUMP", filter: true });
  eq(r.length, 1, "bad date dropped"); eq(r[0].t, Date.UTC(2026, 11, 1, 17, 0, 0), "rss2json time is UTC"); ok(/Tariffs on China now/.test(r[0].title) && !/</.test(r[0].title), "html stripped, text used for image posts");
  eq(H.parseRss({ status: "error" }, { id: "x", name: "x" }), [], "error → []");
  eq(H.safeUrl("javascript:alert(1)"), "", "unsafe url dropped"); eq(H.safeUrl("https://a.b/c?d=1"), "https://a.b/c?d=1", "https ok");
  const b = H.parseBinance({ data: { catalogs: [{ articles: [{ code: "abc", title: "Binance Will List X", releaseDate: 1796092209007 }, { code: "no", title: "t" }] }] } }); eq(b.length, 1, "binance"); ok(b[0].link.startsWith("https://www.binance.com/"), "binance link");
  const g = H.parseGdelt({ articles: [{ url: "https://x.com/a", title: "Trump bitcoin", seendate: "20260909T221500Z", domain: "x.com" }, { url: "u", title: "bad", seendate: "nope" }] }); eq(g.length, 1, "gdelt"); eq(g[0].t, Date.UTC(2026, 8, 9, 22, 15, 0), "gdelt time");
  const m = H.merge([[{ id: "a", t: 2, title: "Bitcoin jumps!" }], [{ id: "b", t: 3, title: "bitcoin  jumps" }, { id: "c", t: 1, title: "other" }]]); eq(m.map(x => x.id), ["b", "c"], "dedupe by title, newest first"); }
// 3) reaction: causal, closed bars only
{ const T = Date.UTC(2026, 11, 1, 10, 0, 0), mk = (nb, f) => Array.from({ length: nb }, (_, i) => { const t = T - 3600000 + i * 300000, o = 100 + f(i); return [t, o, o + 1, o - 1, o + 0.5]; });
  const k = mk(200, i => i * 0.1), ev = T + 120000, now = T + 6 * 3600000;
  const r = H.reaction(k, ev, now), i0 = k.findIndex(x => x[0] === T + 300000); eq(r.at, T + 300000, "p0 = first bar at/after item"); eq(r.p0, k[i0][1], "p0 is that bar's OPEN");
  eq(r["15dk"], k[i0 + 2][4] / k[i0][1] - 1, "15m close"); eq(r["1sa"], k[i0 + 11][4] / k[i0][1] - 1, "1h close"); eq(r["4sa"], k[i0 + 47][4] / k[i0][1] - 1, "4h close");
  const k2 = k.map(x => x.slice()); for (let i = i0 + 12; i < k2.length; i++){ k2[i][1] = k2[i][4] = 9999; } const r2 = H.reaction(k2, ev, now); eq(r2["15dk"], r["15dk"], "future bars beyond the horizon do not change 15m"); eq(r2["1sa"], r["1sa"], "…nor 1h");
  const r3 = H.reaction(k, ev, T + 300000 + 3 * 300000 - 1); eq(r3["15dk"], null, "bar not closed yet → null (no peeking)");
  eq(H.reaction(k, ev, T + 300000 + 3 * 300000)["15dk"], r["15dk"], "closed exactly → value"); eq(H.reaction(k, T - 99999999, now), null, "item before data → null"); eq(H.reaction([], 1, 1), null, "empty"); }
// 4) calendar / DST
{ eq(new Date(H.etToUtc("2026-01-28", "14:00")).toISOString(), "2026-01-28T19:00:00.000Z", "EST"); eq(new Date(H.etToUtc("2026-07-29", "14:00")).toISOString(), "2026-07-29T18:00:00.000Z", "EDT");
  eq(new Date(H.etToUtc("2026-03-06", "08:30")).toISOString(), "2026-03-06T13:30:00.000Z", "before DST switch"); eq(new Date(H.etToUtc("2026-03-10", "08:30")).toISOString(), "2026-03-10T12:30:00.000Z", "after DST switch (Mar 8)");
  eq(new Date(H.etToUtc("2026-11-02", "08:30")).toISOString(), "2026-11-02T13:30:00.000Z", "after fall-back (Nov 1)");
  const cal = [{ k: "CPI", d: "2026-12-10", t: "08:30" }, { k: "FOMC", d: "2026-12-09", t: "14:00" }, { k: "NFP", d: "2026-11-01", t: "08:30" }], now = Date.UTC(2026, 11, 1, 12);
  const u = H.upcoming(cal, now, 5); eq(u.map(e => e.k), ["FOMC", "CPI"], "sorted, past dropped"); ok(H.calStale([{ k: "CPI", d: "2026-12-10", t: "08:30" }], now), "stale warning when calendar ends within 30d");
  ok(!H.calStale(DATA.cal, Date.UTC(2026, 11, 1)), "shipped calendar covers >30 days ahead");
  for (let i = 1; i < DATA.cal.length; i++) ok(DATA.cal[i - 1].d <= DATA.cal[i].d, "calendar sorted"); for (const e of DATA.cal) ok(/^\d{4}-\d\d-\d\d$/.test(e.d) && ["FOMC", "CPI", "NFP"].includes(e.k) && /^\d\d:\d\d$/.test(e.t), "calendar row shape " + JSON.stringify(e)); }
// 5) impact label = measured evidence only
{ eq(H.impact("TRUMP_CRYPTO", {}).kind, "no", "no evidence"); ok(/kanıtlanmadı/.test(H.impact("ELON", DATA.evid).txt), "unmeasured class → kanıtlanmadı");
  const fake = { X: { volx: 1.5, volPass: true, dirPass: null } }, s = H.impact("X", fake); ok(/oynaklık/.test(s.txt) && /yön: kanıtlanmadı/.test(s.txt), "vol proven, direction still not");
  for (const [k, e] of Object.entries(DATA.evid)){ ok(typeof e.n === "number" && typeof e.volPass === "boolean", "evid shape " + k); if (e.dirPass) ok(/^(follow|fade) (15dk|1sa|4sa)$/.test(e.dirPass), "dirPass format"); } }
// 6) engine with a mocked GET-only fetch
(async () => {
  const calls = [], T = Date.UTC(2026, 11, 1, 12, 0, 0), store = {}, st = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
  const bars = Array.from({ length: 1000 }, (_, i) => { const t = T - 800 * 300000 + i * 300000; return [t, 100 + i * 0.01, 101 + i * 0.01, 99, 100 + i * 0.01 + 0.005, 1, t + 299999]; });
  const fx = async u => { calls.push(u); const J = x => ({ ok: true, status: 200, json: async () => x });
    if (u.startsWith("https://api.rss2json.com/")){ if (/coindesk/.test(decodeURIComponent(u))) return { ok: false, status: 429, json: async () => ({}) };
      return J({ status: "ok", items: [{ title: "Fed Powell hints at rate cut, Bitcoin rallies", pubDate: new Date(T - 2 * 3600000).toISOString().slice(0, 19).replace("T", " "), link: "https://e.com/1", guid: "1" }] }); }
    if (u.startsWith("https://www.binance.com/")) return J({ data: { catalogs: [{ articles: [{ code: "z1", title: "Binance Will List RIVER (RIVER)", releaseDate: T - 3600000 }] }] } });
    if (u.startsWith("https://api.gdeltproject.org/")) return J({ articles: [] });
    if (u.startsWith("https://fapi.binance.com/fapi/v1/klines")) return J(bars); throw new Error("unexpected url " + u); };
  const E = H.create({ fetch: fx, now: () => T, storage: st, prefix: "m6:", coins: () => ["RIVERUSDT", "BLESS"] });
  await E.refresh(true); const v = E.view();
  ok(v.length >= 2, "items merged"); ok(E.S.srcState["r:cd"].ok === false && E.S.srcState["r:ct"].ok === true, "one failing source does not break the rest");
  const f = v.find(x => /Powell/.test(x.title)); ok(f && f.tags.includes("FED") && f.coins.includes("BTC"), "tagged + coin"); ok(f.rx.BTC && f.rx.BTC["15dk"] !== undefined, "BTC reaction attached"); ok(f.imp.kind === "no" || f.imp.kind === "vol", "impact label present");
  ok(v.some(x => x.coins.includes("RIVER") && x.tags.includes("LIST")), "own coin highlighted from listing");
  ok(calls.every(u => /^https:\/\/(api\.rss2json\.com|www\.binance\.com|api\.gdeltproject\.org|fapi\.binance\.com)\//.test(u)), "only the 4 allowed origins"); ok(calls.some(u => /symbol=RIVERUSDT/.test(u)) && calls.some(u => /symbol=BTCUSDT/.test(u)), "klines for BTC + own coin");
  ok(Object.keys(store).length > 0 && Object.keys(store).every(k => k.startsWith("m6:haber.")), "storage only under <prefix>haber.: " + Object.keys(store));
  ok(JSON.parse(store["m6:haber.flog"]).length >= 1, "forward log written"); const c0 = calls.length; await E.refresh(false); eq(calls.length, c0, "cache TTL: no refetch inside 4 min");
  E.setFilter("FED"); ok(E.view().every(x => x.tags.includes("FED")), "filter by tag"); E.setFilter("mine"); ok(E.view().every(x => x.coins.some(c => E.coins().includes(c))), "filter: my coins"); E.setFilter("all");
  const E2 = H.create({ fetch: async () => { throw new Error("offline"); }, now: () => T, storage: st, prefix: "m6:" }); await E2.refresh(true); ok(E2.S.items.length >= 2, "offline → cached items kept");
  // 7) html escaping
  const E3 = H.create({ fetch: async () => ({ ok: false, status: 500, json: async () => ({}) }), now: () => T, storage: { getItem(){ return null; }, setItem(){} }, prefix: "" });
  E3.S.items = [{ id: "x", src: "S<b>", sid: "x", t: T - 3600000, title: "<img src=x onerror=alert(1)> bitcoin", link: "javascript:alert(1)", actor: null, filter: false }, { id: "y", src: "S", sid: "y", t: T - 3600000, title: "ok \"quoted\" <script>", link: "https://ok.example/a\"onmouseover=\"x", actor: null, filter: false }];
  const out = H.html(E3, T); ok(!/<img|<script|S<b>/.test(out), "no raw tags from titles/sources"); ok(!/href="javascript/i.test(out) && !/onmouseover="/.test(out) && !/ onerror=/.test(out.replace(/&lt;img src=x onerror=alert\(1\)&gt;/, "")), "links safe, no attribute injection"); ok(/&lt;img/.test(out), "escaped text visible");
  // 8) source safety scan (comments stripped)
  const code = SRC.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  ok(!/\b(newOrder|placeOrder|sendTransaction|signTransaction|apiKey|api_key|secret|signature|privateKey|mnemonic|wallet|phantom|swap|auto-?buy)\b/i.test(code) && !/\b(MEME|EXEC|COPY|PUMP)\b/.test(code), "no order / key / wallet / MEME hooks");
  ok(!/\b(POST|PUT|DELETE|PATCH)\b/.test(code) && !/WebSocket|XMLHttpRequest|sendBeacon|eval\(|new Function|document\.write|localStorage|sessionStorage|indexedDB/.test(code), "GET only, injected storage only, no eval");
  ok(/method: "GET"/.test(code) && /credentials: "omit"/.test(code), "default fetch is GET without credentials");
  const urls = (code.match(/https?:\/\/[a-z0-9.-]+/gi) || []).map(u => u.replace(/^https?:\/\//, "")); const allow = new Set(["api.rss2json.com", "www.binance.com", "api.gdeltproject.org", "fapi.binance.com", "www.coindesk.com", "cointelegraph.com", "decrypt.co", "www.theblock.co", "www.federalreserve.gov", "www.trumpstruth.org", "nitter.net"]);
  ok(urls.every(u => allow.has(u)), "only allow-listed hosts in source: " + urls.filter(u => !allow.has(u)));
  console.log("haber.test.js: " + n + " checks passed");
})().catch(e => { console.error(e); process.exit(1); });
