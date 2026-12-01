/* HABER event study — does news/macro move BTC more than a random matched time, and can the direction be traded net of costs?
   Data (all public, keyless; collected by tools/ scripts, NOT shipped in the app): Binance USDⓈ-M BTCUSDT 5m klines 2021→now; official FOMC dates (federalreserve.gov), BLS CPI/NFP schedules (bls.gov);
   Trump posts: trumpstruth.org archive (timestamps+text), tagged by the SAME haber.js tagText() the app uses.
   Event time → p0 = OPEN of the first 5m bar starting ≥ event time. Horizons 15dk/1sa/4sa. Controls: same wall-clock time (ET for macro, UTC time-of-day for posts), same weekday class, random days within ±60 days, no macro event that day.
   Vol test: mean|r| event / mean|r| control (paired bootstrap, 99.86% CI = 0.05/36 Bonferroni). PASS needs n≥20, CI lower >1 AND ratio >1 in both chronological halves.
   Dir test (event direction is unknown, so the only tradable rule is: follow / fade the first 5-minute bar): entry at the close of the first bar, exit at the horizon, cost 0.12% round trip. PASS needs n≥30, mean>0, CI lower >0, both halves >0, and better than the same rule at control times.
   Run: node tools/study.js <dataDir> → writes results to <dataDir>/study.json and prints a summary. */
"use strict";
const fs = require("fs"), path = require("path"), H = require(path.join(__dirname, "..", "haber.js"));
const DIR = process.argv[2] || "/workspace/haber-data", OUT = process.argv[3] || path.join(DIR, "study.json");
const H5 = 300000, HB = { "15dk": 3, "1sa": 12, "4sa": 48 }, COST = 0.0012, B = 3000, ALPHA = 0.05 / 36, MINVOL = 20, MINDIR = 30;
let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const bars = JSON.parse(fs.readFileSync(path.join(DIR, "btc5m.json"))); const idx = new Map(bars.map((b, i) => [b[0], i]));
const cal = JSON.parse(fs.readFileSync(path.join(DIR, "cal_full.json"))), T_END = bars[bars.length - 1][0], T_BEG = bars[0][0];
const trump = fs.readFileSync(path.join(DIR, "trump.jsonl"), "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)).map(x => ({ t: Date.parse(x.t), x: x.x })).filter(x => x.t >= T_BEG && x.t <= T_END - 5 * 3600000).sort((a, b) => a.t - b.t);
const macro = cal.map(e => ({ k: e.k, d: e.d, at: H.etToUtc(e.d, e.t) })).filter(e => e.at >= T_BEG && e.at <= T_END - 5 * 3600000), macroDays = new Set(cal.map(e => e.d));
const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
function meas(t){ const T0 = Math.ceil(t / H5) * H5, i = idx.get(T0); if (i == null) return null; const o = { p0: bars[i][1], c1: bars[i][4], rF: bars[i][4] / bars[i][1] - 1 };
  for (const [n, hb] of Object.entries(HB)){ const j = idx.get(T0 + (hb - 1) * H5); if (j == null || j !== i + hb - 1) return null; o[n] = bars[j][4] / o.p0 - 1; o["x" + n] = bars[j][4] / o.c1 - 1; } return o; }
const wk = t => { const d = new Date(t).getUTCDay(); return d === 0 || d === 6 ? "we" : "wd"; };
function ctrlTimes(ev, mode, n = 20){ const out = []; let tries = 0, DAY = 864e5;
  while (out.length < n && tries++ < 400){ const dd = Math.floor((rnd() * 2 - 1) * 60); if (!dd) continue; let t;
    if (mode.et){ const d = new Date(Date.parse(ev.d + "T12:00:00Z") + dd * DAY).toISOString().slice(0, 10); if (macroDays.has(d)) continue; t = H.etToUtc(d, mode.et); if (wk(t) === "we") continue; }
    else { t = ev.t + dd * DAY; const d = new Date(t).toISOString().slice(0, 10); if (macroDays.has(d)) continue; if (wk(t) !== wk(ev.t)) continue; }
    if (t < T_BEG || t > T_END - 5 * 3600000) continue; out.push(t); } return out; }
const pct = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s[Math.max(0, Math.min(s.length - 1, Math.floor(q * s.length)))]; };
function boot(fn, n){ const o = []; for (let b = 0; b < B; b++){ const ix = Array.from({ length: n }, () => Math.floor(rnd() * n)); o.push(fn(ix)); } return [pct(o, ALPHA), pct(o, 1 - ALPHA)]; }
function study(name, evs, mode){
  const rows = []; for (const ev of evs){ const m = meas(ev.t); if (!m) continue; const cs = ctrlTimes(ev, mode).map(meas).filter(Boolean); if (cs.length < 5) continue; rows.push({ t: ev.t, m, cs }); }
  const n = rows.length, res = { name, n, from: n ? new Date(rows[0].t).toISOString().slice(0, 10) : null, to: n ? new Date(rows[n - 1].t).toISOString().slice(0, 10) : null, h: {} };
  const hv = Math.floor(n / 2);
  for (const hn of Object.keys(HB)){
    const ev = rows.map(r => Math.abs(r.m[hn])), ct = rows.map(r => mean(r.cs.map(c => Math.abs(c[hn]))));
    const ratio = (ix, A, Bc) => mean(ix.map(i => A[i])) / mean(ix.map(i => Bc[i])), all = rows.map((_, i) => i);
    const volx = n ? ratio(all, ev, ct) : NaN, ci = n >= 5 ? boot(ix => ratio(ix, ev, ct), n) : [NaN, NaN];
    const h1 = ratio(all.slice(0, hv), ev, ct), h2 = ratio(all.slice(hv), ev, ct);
    const o = { volx, ci, halves: [h1, h2], volPass: n >= MINVOL && ci[0] > 1 && h1 > 1 && h2 > 1, evAbs: mean(ev), ctAbs: mean(ct), signedMean: mean(rows.map(r => r.m[hn])), dir: {} };
    for (const [nm, sg] of [["follow", 1], ["fade", -1]]){
      const net = rows.map(r => r.m.rF === 0 ? 0 : sg * Math.sign(r.m.rF) * r.m["x" + hn] - COST), cn = rows.map(r => mean(r.cs.map(c => (c.rF === 0 ? 0 : sg * Math.sign(c.rF) * c["x" + hn] - COST))));
      const m = mean(net), cci = n >= 5 ? boot(ix => mean(ix.map(i => net[i])), n) : [NaN, NaN], a = mean(net.slice(0, hv)), b = mean(net.slice(hv)), cm = mean(cn);
      o.dir[nm] = { mean: m, ci: cci, halves: [a, b], ctrl: cm, hit: mean(net.map(x => x > 0 ? 1 : 0)), pass: n >= MINDIR && m > 0 && cci[0] > 0 && a > 0 && b > 0 && m > cm }; }
    res.h[hn] = o; }
  return res; }
const out = { built: new Date().toISOString().slice(0, 10), cost: COST, bars: { from: new Date(T_BEG).toISOString().slice(0, 10), to: new Date(T_END).toISOString().slice(0, 10), n: bars.length }, tests: 36, alpha: ALPHA, classes: {} };
for (const k of ["FOMC", "CPI", "NFP"]) out.classes[k] = study({ FOMC: "FOMC faiz kararı", CPI: "ABD CPI", NFP: "ABD NFP" }[k], macro.filter(e => e.k === k).map(e => ({ t: e.at, d: e.d })), { et: k === "FOMC" ? "14:00" : "08:30" });
// Trump posts: same tagger as the app; de-cluster (first post of a class, ≥4 h since the previous one of that class); drop posts within -1h/+4h of a macro release
const near = t => macro.some(e => t >= e.at - 3600000 && t <= e.at + 4 * 3600000);
const cls = {}; for (const p of trump){ const tg = H.tagText(p.x, "TRUMP"); if (!tg.rel || near(p.t)) continue; for (const c of ["TRUMP_ALL", tg.cls]) (cls[c] = cls[c] || []).push(p); }
const NAMES = { TRUMP_ALL: "Trump (piyasa ilgili, hepsi)", TRUMP_CRYPTO: "Trump · kripto", TRUMP_TARIFE: "Trump · tarife/Çin/ticaret", TRUMP_FED: "Trump · Fed/faiz/ekonomi" };
for (const c of Object.keys(NAMES)){ const list = []; let last = -1e18; for (const p of cls[c] || []) if (p.t - last >= 4 * 3600000){ list.push(p); last = p.t; } out.classes[c] = study(NAMES[c], list, {}); out.classes[c].raw = (cls[c] || []).length; }
fs.writeFileSync(OUT, JSON.stringify(out));
for (const [k, r] of Object.entries(out.classes)){ const o = r.h["1sa"]; console.log(k.padEnd(13), "n=" + r.n, r.from + ".." + r.to, "vol1h ×" + o.volx.toFixed(2), "CI[" + o.ci.map(x => x.toFixed(2)) + "]", o.volPass ? "PASS" : "no", "| 15m ×" + r.h["15dk"].volx.toFixed(2), "4h ×" + r.h["4sa"].volx.toFixed(2), "| follow1h " + (o.dir.follow.mean * 100).toFixed(3) + "% fade1h " + (o.dir.fade.mean * 100).toFixed(3) + "%", Object.keys(HB).flatMap(h => ["follow", "fade"].filter(d => r.h[h].dir[d].pass).map(d => d + h)).join(",") || "dir:none"); }
