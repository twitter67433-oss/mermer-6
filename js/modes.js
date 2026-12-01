/* MERMER 6 — extra modes on top of the MERMER PRO engine (core.js): SHORT SQUEEZE detector, SCALP (15m), GRID suitability/plan + simulator.
   Pure and causal: everything at bar i reads bars ≤ i only (closed candles). Shared 1:1 by the app and by tools/bt.js, so live == tested.
   Nothing here places orders. Fixed pre-registered parameters (nothing fitted). */
"use strict";
(function (root, f){ const M = f(typeof module === "object" && module.exports ? require("./core.js") : root.MPC); if (typeof module === "object" && module.exports) module.exports = M; else root.M6M = M; })(typeof self !== "undefined" ? self : this, function (C){
const N = null, M15 = 900000, fin = x => typeof x === "number" && isFinite(x);
const PAR = { sqzFr: -0.0005, sqzVr: 1.3, sqzFlow: 0.05, scMaxStopAtr: 1.5, sc2Vr: 2.0, sc2Flow: 0.1, sc2Body: 0.6, sc2Stop: 0.8, sc2Tp: 1.0, scTimeout: 6, sc2Timeout: 4,
  gridHalfAtr: 8, gridMinAtr: 3, gridSpAtr: 0.8, gridMinSp: 0.004, gridHorizon: 96, gridFee: 0.0005, gridAdxMax: 22, gridMinN: 4, gridMaxN: 60, gridMid: 0.2 };
const NAMES = { SQZ: "Short squeeze (negatif fonlama + geri alım)", SC1: "Scalp: VWAP'a dönüş", SC2: "Scalp: hacimli kırılım" };
function addCand(P, i, key, r, out, extra){
  const a = P.atr[i], c = P.c[i], R = Math.abs(c - r.stop), ra = R/a, ok = ra >= 0.5 && ra <= 3.0 && R/c >= 3*C.costRT(P, i);
  if (!ok){ out.rej.push({ key, why: ra < 0.5 ? "stop çok dar (" + ra.toFixed(2) + " ATR)" : ra > 3 ? "stop çok geniş (" + ra.toFixed(2) + " ATR)" : "stop mesafesi maliyetin 3 katından az" }); return; }
  const tpR = r.tpR || 2; const cd = Object.assign({ key, name: NAMES[key], dir: r.dir, entry: c, stop: r.stop, R, rr: tpR, tpR, why: r.why, tp1: c + r.dir*R, tp2: c + r.dir*tpR*R,
    inv: "15dk kapanış " + (r.dir > 0 ? "< " : "> ") + r.stop.toPrecision(6) + " veya " + (r.timeout || 32)*15/60 + " saat içinde hedef yok", timeout: r.timeout || 32 }, extra || {});
  if (r.tp) { cd.tp = r.tp; cd.tp2 = r.tp; cd.tp1 = r.tp; cd.rr = Math.abs(r.tp - c)/R; cd.tpR = cd.rr; } out.cands.push(cd); }
/* (1) SHORT SQUEEZE: funding deeply negative (shorts pay, crowd is short) + price reclaims EMA20 & VWAP with taker buying → long squeeze-trade.
   OI rising and short liquidations are NOT part of the tested rule (no long OI / liquidation history exists) → shown live as "teyit", unvalidated. */
function sqz(P, i, fam){ const b = P.b, c = P.c[i], a = P.atr[i], fr = fam.pos.fr; if (fr == null || fr > PAR.sqzFr) return N;
  let was = false; for (let k = i - 3; k < i; k++) if (P.e20[k] != null && b[k].c < P.e20[k]) was = true;
  if (!(was && P.e20[i] != null && c > P.e20[i] && c > P.vw[i] && c > b[i].o)) return N;
  if (!(P.vr[i] >= PAR.sqzVr)) return { rej: "hacim zayıf (<" + PAR.sqzVr + "×)" }; if (!(P.d4[i] != null && P.d4[i] > PAR.sqzFlow)) return { rej: "taker alımı onaylamıyor" };
  let lo = Infinity; for (let k = i - 5; k <= i; k++) lo = Math.min(lo, b[k].l);
  return { dir: 1, stop: lo - 0.2*a, why: ["fonlama " + (fr*100).toFixed(3) + "% (aşırı negatif: kalabalık short)", "fiyat EMA20 ve günlük VWAP üstüne geri döndü", "hacim " + P.vr[i].toFixed(1) + "×, taker alım " + (P.d4[i]*100).toFixed(0) + "%"] }; }
/* (5) SCALP 15m. SC1: stretched from VWAP (≥1.5 ATR) + RSI extreme + reversal candle → target VWAP.  SC2: 20-bar breakout candle with 2× volume + taker flow → 1R target, tight stop. */
function sc1(P, i){ const b = P.b, c = P.c[i], a = P.atr[i], v = P.vw[i], x = b[i]; const dv = (v - c)/a; let dir = 0;
  if (dv >= 1.5 && P.rsi[i] != null && Math.min(P.rsi[i], P.rsi[i - 1] ?? 50) < 32 && c > x.o && c > b[i - 1].c) dir = 1; else if (dv <= -1.5 && P.rsi[i] != null && Math.max(P.rsi[i], P.rsi[i - 1] ?? 50) > 68 && c < x.o && c < b[i - 1].c) dir = -1; else return N;
  const stop = dir > 0 ? Math.min(x.l, b[i - 1].l) - 0.2*a : Math.max(x.h, b[i - 1].h) + 0.2*a, R = Math.abs(c - stop);
  if (R > PAR.scMaxStopAtr*a) return { rej: "stop çok geniş (scalp)" }; if (Math.abs(v - c) < R) return { rej: "VWAP hedefi < 1R" };
  return { dir, stop, tp: v, timeout: PAR.scTimeout, why: ["VWAP'tan " + Math.abs(dv).toFixed(1) + " ATR uzak", "RSI aşırılık + dönüş mumu", "hedef: VWAP (" + v.toPrecision(5) + ")"] }; }
function sc2(P, i){ const b = P.b, c = P.c[i], a = P.atr[i], x = b[i], rg = (x.h - x.l) || 1e-12; let hi = -Infinity, lo = Infinity; for (let k = i - 20; k < i; k++){ hi = Math.max(hi, b[k].h); lo = Math.min(lo, b[k].l); }
  const dir = c > hi ? 1 : c < lo ? -1 : 0; if (!dir) return N; if (Math.abs(c - x.o)/rg < PAR.sc2Body) return N;
  if (!(P.vr[i] >= PAR.sc2Vr)) return N; if (!(P.d4[i] != null && dir*P.d4[i] >= PAR.sc2Flow)) return N;
  const stop = c - dir*PAR.sc2Stop*a; return { dir, stop, tpR: PAR.sc2Tp, timeout: PAR.sc2Timeout, why: ["20 mum " + (dir > 0 ? "tepesi" : "dibi") + " hacimli kırıldı", "hacim " + P.vr[i].toFixed(1) + "×, taker " + (P.d4[i]*100).toFixed(0) + "%", "kısa hedef 1R, dar stop 0.8 ATR"] }; }
/* (4) GRID: neutral futures grid. Range from the last confirmed swing high/low clipped to ±8 ATR(15m) (min width 3 ATR each side → ≥6 ATR), spacing = max(0.8 ATR, 0.4 %),
   N = width/spacing (4…60), cells below price are LONG cells (buy L_k, sell L_k+1), cells above are SHORT cells (sell L_k+1, buy back L_k). No initial inventory. */
function gridPlan(P, i, fam, rg){ const a = P.atr[i], c = P.c[i]; if (a == null) return N; const sl = P.stL[i], sh = P.stH[i];
  let lo = sl != null && sl < c ? Math.max(sl, c - PAR.gridHalfAtr*a) : c - 0.75*PAR.gridHalfAtr*a, hi = sh != null && sh > c ? Math.min(sh, c + PAR.gridHalfAtr*a) : c + 0.75*PAR.gridHalfAtr*a;
  lo = Math.min(lo, c - PAR.gridMinAtr*a); hi = Math.max(hi, c + PAR.gridMinAtr*a);
  const sp = Math.max(PAR.gridSpAtr*a/c, PAR.gridMinSp), n = Math.max(PAR.gridMinN, Math.min(PAR.gridMaxN, Math.round((hi - lo)/(c*sp)))), spPct = (hi - lo)/n/c, fee = PAR.gridFee, net = spPct - 2*fee;
  const trendOk = fam && fam.trend.adx1h != null ? fam.trend.adx1h < PAR.gridAdxMax : false, regOk = rg && (rg.r === "YATAY" || (rg.r === "GEÇİŞ" && trendOk && P.bbwRank[i] != null && P.bbwRank[i] < 0.6));
  const mid = (c - lo)/(hi - lo) >= PAR.gridMid && (c - lo)/(hi - lo) <= 1 - PAR.gridMid, costOk = net > 0 && net >= 1.0*fee*2;
  const why = []; if (!regOk) why.push("trend/geçiş: yatay değil (rejim " + (rg ? rg.r : "?") + (fam && fam.trend.adx1h != null ? ", ADX1s " + fam.trend.adx1h.toFixed(0) : "") + ")"); if (!mid) why.push("fiyat aralığın ortasında değil"); if (!costOk) why.push("hücre kârı ücreti karşılamıyor");
  return { lo, hi, n, spPct, net, fee, c, atr: a, suitable: regOk && mid && costOk, regOk, mid, costOk, why, width: (hi - lo)/c }; }
/* grid liquidation helper: worst case = every long cell filled (price at the bottom) with total long notional = (n/2) cells; margin = capital/lev; liq price of the average position. */
function gridLiq(plan, lev, mmr = 0.005){ const nLong = plan.n*(plan.c - plan.lo)/(plan.hi - plan.lo); const avg = (plan.c + plan.lo)/2; const liqD = 1/lev - mmr; const liq = avg*(1 - liqD);
  return { avg, liq, liqPct: (plan.c - liq)/plan.c, belowRange: liq < plan.lo, nLong, safeLev: Math.max(1, Math.floor(1/(((plan.c - plan.lo)/plan.c) + 0.02 + mmr))) }; }
function evalModes(P, i){ const fam = C.families(P, i), rg = C.regime(P, i, fam), out = { fam, rg, cands: [], rej: [], grid: null };
  if (i < 100 || !rg.ok) return out;
  const r1 = sqz(P, i, fam); if (r1){ if (r1.rej) out.rej.push({ key: "SQZ", why: r1.rej }); else addCand(P, i, "SQZ", r1, out); }
  for (const [k, fn] of [["SC1", sc1], ["SC2", sc2]]){ const r = fn(P, i); if (r){ if (r.rej) out.rej.push({ key: k, why: r.rej }); else addCand(P, i, k, r, out); } }
  out.grid = gridPlan(P, i, fam, rg); return out; }
/* scalp resolver: MKT entry at next open, stop first on ambiguous bars (gap → open, stop slippage 2×), one full target at cd.tp (or tpR·R), timeout bars → exit at close. taker fees both sides, spread/slippage by 24h volume, funding. */
function simScalp(P, i, cd){ const b = P.b, n = b.length, d = cd.dir, sl = C.slipFor(P.qv24[i]); if (i + 1 >= n) return N; const x0 = b[i + 1]; if (d > 0 ? x0.o <= cd.stop : x0.o >= cd.stop) return { fill: false, why: "açılışta stop geçildi" };
  const e = x0.o*(1 + d*sl), R = d*(e - cd.stop); if (!(R > 0)) return { fill: false, why: "giriş stopun ötesinde" }; const tp = cd.tp != null ? cd.tp : e + d*cd.tpR*R; if (d*(tp - e) <= 0) return { fill: false, why: "hedef girişin gerisinde" };
  const last = Math.min(n - 1, i + 1 + (cd.timeout || 4)); let px = N, out = "TO", xj = -1;
  for (let j = i + 1; j <= last; j++){ const x = b[j];
    if (d > 0 ? x.o <= cd.stop : x.o >= cd.stop){ px = x.o*(1 - d*sl*C.COST.stopX); out = "SL"; xj = j; break; }
    if (d > 0 ? x.l <= cd.stop : x.h >= cd.stop){ px = cd.stop*(1 - d*sl*C.COST.stopX); out = "SL"; xj = j; break; }
    if (d > 0 ? x.h >= tp : x.l <= tp){ px = tp; out = "TP"; xj = j; break; }
    if (j === last){ if (last === n - 1 && last < i + 1 + (cd.timeout || 4)) return { fill: true, open: true }; px = x.c*(1 - d*sl); xj = j; } }
  const pnl = d*(px - e)/e, fees = 2*C.COST.taker; let fund = 0; const t0 = b[i + 1].t, t1 = b[xj].t + M15; for (const [t, r] of (P.fr || [])) if (t > t0 && t <= t1) fund += d*r;
  const Rf = R/e, net = pnl - fees - fund; return { fill: true, open: false, dir: d, entry: e, ej: i + 1, xj, R, Rf, out, grossR: pnl/Rf, netR: net/Rf, feesR: fees/Rf, fundR: fund/Rf, bars: xj - i, t0, t1 }; }
/* grid session simulator (neutral grid, see gridPlan). Path inside a bar: O→L→H→C for a green bar, O→H→L→C for a red bar; a level fills only if price crosses it (conservative). Fees gridFee per fill on cell notional;
   range exit: a close beyond range ± 1 spacing closes all inventory at market (slippage ×2 on the losing side); horizon: close all at market. Return in R units: 1R = 1 % of grid capital (capital = n × cell notional). */
function simGrid(P, i, plan, H){ const b = P.b, n = b.length, horizon = H || PAR.gridHorizon; if (i + 1 >= n) return N; const { lo, hi, n: cells, c: c0, fee } = plan, w = (hi - lo)/cells, sl = C.slipFor(P.qv24[i]);
  const st = new Array(cells).fill(0), ent = new Array(cells).fill(0), side = []; for (let k = 0; k < cells; k++) side.push(lo + (k + 1)*w <= c0 ? 1 : lo + k*w >= c0 ? -1 : ((lo + (k + 0.5)*w) < c0 ? 1 : -1));
  let pnl = 0, fees = 0, fills = 0, fund = 0, endJ = -1, out = "TO"; const last = Math.min(n - 1, i + horizon); let prev = c0, open = 0;
  const fill = (k, px, kind) => { fees += fee; fills++; if (kind === "ob"){ st[k] = 1; ent[k] = px; } else if (kind === "os"){ st[k] = -1; ent[k] = px; } else if (kind === "cl"){ pnl += (px/ent[k] - 1); st[k] = 0; } else { pnl += (ent[k]/px - 1); st[k] = 0; } };
  const seg = (x, y) => { if (y < x){ const k1 = Math.min(cells, Math.floor((x - lo)/w + 1e-12)), k0 = Math.max(0, Math.ceil((y - lo)/w - 1e-12)); for (let k = k1; k >= k0; k--){ const L = lo + k*w; if (!(L < x && L >= y)) continue; // crossing level L_k downward
        if (k < cells && side[k] === 1 && st[k] === 0) fill(k, L, "ob"); if (k < cells && side[k] === -1 && st[k] === -1) fill(k, L, "cs"); } }
    else if (y > x){ const k0 = Math.max(0, Math.ceil((x - lo)/w - 1e-12)), k1 = Math.min(cells, Math.floor((y - lo)/w + 1e-12)); for (let k = k0; k <= k1; k++){ const L = lo + k*w; if (!(L > x && L <= y)) continue; // crossing level L_k upward → upper bound of cell k-1, lower bound of cell k
        if (k >= 1 && side[k - 1] === 1 && st[k - 1] === 1) fill(k - 1, L, "cl"); if (k >= 1 && side[k - 1] === -1 && st[k - 1] === 0) fill(k - 1, L, "os"); } } };
  const closeAll = (px, slipMul) => { for (let k = 0; k < cells; k++){ if (st[k] === 1){ const p = px*(1 - sl*slipMul); pnl += (p/ent[k] - 1); fees += fee; st[k] = 0; } else if (st[k] === -1){ const p = px*(1 + sl*slipMul); pnl += (ent[k]/p - 1); fees += fee; st[k] = 0; } } };
  for (let j = i + 1; j <= last; j++){ const x = b[j], g = x.c >= x.o; const pts = g ? [x.o, x.l, x.h, x.c] : [x.o, x.h, x.l, x.c]; let p = prev; for (const q of pts){ seg(p, q); p = q; } prev = x.c; endJ = j;
    if (x.c < lo - w){ closeAll(x.c, 2); out = "ALT"; break; } if (x.c > hi + w){ closeAll(x.c, 2); out = "ÜST"; break; }
    if (j === last){ if (last === n - 1 && last < i + horizon){ return { fill: true, open: true }; } closeAll(x.c, 1); } }
  const t0 = b[i + 1].t, t1 = b[endJ].t + M15; let inv = 0; for (let k = 0; k < cells; k++) inv += st[k]; 
  // funding on inventory is small and unknown path → approximate with average |net inventory| ≈ cells/4 notionals, charged against us in absolute terms (conservative)
  for (const [t, r] of (P.fr || [])) if (t > t0 && t <= t1) fund += Math.abs(r)*cells*0.25;
  const net = pnl - fees - fund, cap = cells, pct = net/cap; return { fill: true, open: false, xj: endJ, ej: i + 1, out, fills, netPct: pct, netR: pct/0.01, grossPct: pnl/cap, feePct: fees/cap, fundPct: fund/cap, cellsPct: plan.net, t0, t1, bars: endJ - i }; }
return Object.assign({}, C, { PAR, NAMES, evalModes, simScalp, simGrid, gridPlan, gridLiq, sqz, sc1, sc2 });
});
