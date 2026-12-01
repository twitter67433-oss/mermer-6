/* MERMER 6 — history for the six coins only. Public Binance USD-M GET endpoints (no keys). 
   node tools/fetch.js → $M6_DATA (default /workspace/m6-data)/<SYM>.json {s, onboard, b:[[t,o,h,l,c,v,qv,tbq]], fr:[[t,rate]]} — ALL available 15m history since listing. */
"use strict";
const fs = require("fs"), B = "https://fapi.binance.com", OUT = process.env.M6_DATA || "/workspace/m6-data", M15 = 900000;
const COINS = ["BLESS", "EVAA", "AKE", "BTW", "RIVER", "FIGHT"], sleep = ms => new Promise(r => setTimeout(r, ms));
async function fj(p){ for (let a = 0; a < 6; a++){ try { const r = await fetch(B + p); if (r.status === 429 || r.status === 418){ await sleep(30000); continue; } if (!r.ok) throw new Error("HTTP " + r.status); return await r.json(); } catch(e){ if (a === 5) throw e; await sleep(2000); } } }
(async () => { fs.mkdirSync(OUT, { recursive: true }); const info = await fj("/fapi/v1/exchangeInfo"), end = Math.floor(Date.now()/M15)*M15; const meta = {};
  for (const c of COINS){ const s = c + "USDT", x = info.symbols.find(y => y.symbol === s); if (!x) { console.error("NOT ON FUTURES:", s); continue; }
    const b = []; let st = x.onboardDate; while (st < end){ const k = await fj(`/fapi/v1/klines?symbol=${s}&interval=15m&limit=1500&startTime=${st}&endTime=${end - 1}`); if (!k.length) break; for (const q of k) b.push([+q[0], +q[1], +q[2], +q[3], +q[4], +q[5], +q[7], +q[10]]); st = +k[k.length - 1][0] + M15; if (k.length < 1500) break; await sleep(60); }
    const fr = []; let f0 = x.onboardDate - 864e5; while (f0 < end){ const r = await fj(`/fapi/v1/fundingRate?symbol=${s}&startTime=${f0}&endTime=${end}&limit=1000`); if (!r.length) break; for (const q of r) fr.push([+q.fundingTime, +q.fundingRate]); f0 = +r[r.length - 1].fundingTime + 1; if (r.length < 1000) break; }
    fs.writeFileSync(`${OUT}/${s}.json`, JSON.stringify({ s, onboard: x.onboardDate, b, fr })); meta[s] = { onboard: x.onboardDate, bars: b.length, first: b[0] && b[0][0], last: b[b.length - 1] && b[b.length - 1][0], funding: fr.length, tick: x.filters.find(f => f.filterType === "PRICE_FILTER").tickSize }; console.error(s, b.length, "bars", fr.length, "funding"); }
  fs.writeFileSync(OUT + "/_meta.json", JSON.stringify({ end, made: Date.now(), meta })); console.error("done"); })();
