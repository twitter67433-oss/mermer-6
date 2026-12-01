/* MERMER 6 backtest — every mode of the app on ONLY BLESS, EVAA, AKE, BTW, RIVER, FIGHT, vs a random baseline, with real costs.
   Modes: LONG / SHORT (the four MERMER PRO setups TPB, RREV, BRK, SWP split by direction, entries MKT = next open, PB = pullback limit), SQZ (short squeeze), SCALP (SC1, SC2, 15m), GRID (neutral grid, suitability-gated).
   All 15m history since listing (first 10 days warm-up). Two halves per coin (middle of that coin's history). Parameters FIXED beforehand (js/core.js, js/modes.js) — nothing fitted.
   Costs: taker 0.05 %/side (limit pullback entry maker 0.02 %), spread+slippage by 24h volume tier (≤0.10 %/side; stops 2×), funding; grid: 0.05 %/fill. Engine's $20M 24h-volume gate lowered to $1M (small coins).
   PASS rule (declared before running; stricter than MERMER PRO): in BOTH halves n ≥ 30, expectancy > 0, 95 % CI lower bound > −0.05 R, better than the random baseline mean AND p ≤ 0.05 vs random.
   Random baseline: same coin, same half, same direction, same ATR stop distance (grid: random start bar), same exits, random entry bar (REPS repeats).
   node tools/bt.js → tools/result.json */
"use strict";
const fs = require("fs"), path = require("path"), M = require("../js/modes.js"), C = M;
const DATA = process.env.M6_DATA || "/workspace/m6-data", REPS = +(process.env.REPS || 200), LIQ = +(process.env.LIQ || 1e6), OUTF = process.env.OUT || "result.json";
const meta = JSON.parse(fs.readFileSync(DATA + "/_meta.json")).meta, syms = Object.keys(meta), WARM = 10*864e5;
const rnd = C.rng(20261201), T = [], RB = [], cov = {}, nSig = {};
const grp = t => t.key === "SQZ" ? "SQZ" : t.key === "SC1" || t.key === "SC2" ? "SCALP" : t.key === "GRID" ? "GRID" : t.dir > 0 ? "LONG" : "SHORT";
for (const s of syms){
  const d = JSON.parse(fs.readFileSync(`${DATA}/${s}.json`)); const b = d.b.map(x => ({ t: x[0], o: x[1], h: x[2], l: x[3], c: x[4], v: x[5], qv: x[6], tb: x[7] }));
  const START = b[0].t + WARM, END = b[b.length - 1].t + C.M15, SPLIT = START + Math.floor((END - START)/2/864e5)*864e5; cov[s] = { start: START, split: SPLIT, end: END, bars: b.length };
  const P = C.prepare(b, { fr: d.fr, liqMin: LIQ }); const free = {}, mine = []; nSig[s] = { setups: 0, gridSuitable: 0, gridValid: 0, bars: 0 };
  for (let i = 100; i < b.length - 1; i++){ const t = b[i].t + C.M15; if (t < START || t >= END) continue; nSig[s].bars++;
    const ev = C.evalAt(P, i), em = M.evalModes(P, i), half = t < SPLIT ? 1 : 2;
    const push = (cd, mode, r, simKind) => { free[cd.key + "|" + mode] = r.xj + 1; const tr = { sym: s, key: cd.key, mode, dir: cd.dir, rg: ev.rg.r, t, half, ra: cd.R/P.atr[i], tpR: cd.tpR, timeout: cd.timeout, sim: simKind, ...r }; T.push(tr); mine.push(tr); };
    for (const cd of ev.cands.concat(em.cands)){ nSig[s].setups++;
      if (cd.key === "SC1" || cd.key === "SC2"){ const k = cd.key + "|MKT"; if ((free[k] || 0) > i) continue; const r = M.simScalp(P, i, cd); if (!r || !r.fill || r.open){ if (r && !r.fill) free[k] = i + 1; continue; } push(cd, "MKT", r, "scalp"); continue; }
      for (const m of ["MKT", "PB"]){ const k = cd.key + "|" + m; if ((free[k] || 0) > i) continue; const r = C.simTrade(P, i, cd, m); if (!r || !r.fill || r.open){ if (r && !r.fill) free[k] = i + 1; continue; } push(cd, m, r, "std"); } }
    if (em.grid){ nSig[s].gridValid++; if (em.grid.suitable){ nSig[s].gridSuitable++; if ((free["GRID"] || 0) <= i){ const r = M.simGrid(P, i, em.grid); if (r && r.fill && !r.open){ free["GRID"] = r.xj + 1; const tr = { sym: s, key: "GRID", mode: "NEUTRAL", dir: 0, rg: ev.rg.r, t, half, sim: "grid", grossR: r.grossPct/0.01, feesR: r.feePct/0.01, fundR: r.fundPct/0.01, plan: { n: em.grid.n, sp: em.grid.spPct }, ...r }; T.push(tr); mine.push(tr); } } } } }
  const lo1 = b.findIndex(x => x.t + C.M15 >= START), sp = b.findIndex(x => x.t + C.M15 >= SPLIT), hi2 = b.length - 2;
  for (let rep = 0; rep < REPS; rep++) for (const tr of mine){ const [a, z] = tr.half === 1 ? [lo1, sp - 1] : [sp, hi2];
    for (let tries = 0; tries < 20; tries++){ const i = a + Math.floor(rnd()*(z - a)); if (!(P.qv24[i] >= P.o.liqMin) || P.atr[i] == null || i < 100) continue; let r;
      if (tr.sim === "grid"){ const fam = C.families(P, i), rg = C.regime(P, i, fam); if (!rg.ok) continue; const plan = M.gridPlan(P, i, fam, rg); if (!plan) continue; r = M.simGrid(P, i, plan); }
      else { const c = P.c[i], stop = c - tr.dir*tr.ra*P.atr[i]; r = tr.sim === "scalp" ? M.simScalp(P, i, { dir: tr.dir, stop, tpR: tr.tpR, timeout: tr.timeout }) : C.simTrade(P, i, { dir: tr.dir, entry: c, stop }, tr.mode); }
      if (!r || !r.fill || r.open) continue; RB.push({ sym: s, rep, key: tr.key, mode: tr.mode, dir: tr.dir, half: tr.half, netR: r.netR }); break; } }
  process.stderr.write(".");
}
console.error("\ntrades", T.length, "random", RB.length);
const st = L => C.stats(L, { rng: C.rng(7), boot: 2000 });
function randCmp(sym, key, mode, dirSign, half, actual){ const by = new Map(); for (const x of RB) if ((!sym || x.sym === sym) && x.key === key && x.mode === mode && (dirSign === 0 || Math.sign(x.dir) === dirSign || key === "GRID") && x.half === half){ const v = by.get(x.rep) || [0, 0]; v[0] += x.netR; v[1]++; by.set(x.rep, v); }
  const ms = [...by.values()].map(v => v[0]/v[1]).sort((a, b) => a - b); if (!ms.length) return {}; return { rand: ms.reduce((s, x) => s + x, 0)/ms.length, p: (ms.filter(x => x >= actual).length + 1)/(ms.length + 1) }; }
const res = { meta: { cov, liqMin: LIQ, reps: REPS, cost: C.COST, par: M.PAR, made: Date.now(), coins: syms, nSig }, rows: [] };
const combos = [...new Set(T.map(t => grp(t) + "|" + t.key + "|" + t.mode))];
for (const cb of combos.sort()) for (const sym of ["ALL", ...syms]){ const [g, key, mode] = cb.split("|"); const L = T.filter(t => grp(t) === g && t.key === key && t.mode === mode && (sym === "ALL" || t.sym === sym)); const ds = g === "LONG" || g === "SQZ" ? 1 : g === "SHORT" ? -1 : 0;
  const row = { group: g, key, mode, sym, name: M.NAMES[key] || (C.STRATS[key] && C.STRATS[key].name) || "Grid (nötr)" };
  for (const h of [1, 2, 0]){ const LL = h ? L.filter(t => t.half === h) : L, s = LL.length ? st(LL) : { n: 0 }; const rc = s.n && h ? randCmp(sym === "ALL" ? null : sym, key, mode, ds, h, s.exp) : {}; row["h" + h] = Object.assign(s, { rand: rc.rand ?? null, randP: rc.p ?? null }); }
  const ok = h => row[h].n >= 30 && row[h].exp > 0 && row[h].ciLo > -0.05 && row[h].rand != null && row[h].exp > row[h].rand && row[h].randP <= 0.05;
  row.pass = ok("h1") && ok("h2"); res.rows.push(row); }
res.status = {}; for (const s of syms){ res.status[s] = {}; for (const g of ["LONG", "SHORT", "SQZ", "SCALP", "GRID"]){ const p = res.rows.filter(r => r.sym === s && r.group === g && r.pass); res.status[s][g] = { active: p.length > 0, by: p.map(r => ({ key: r.key, mode: r.mode })) }; } }
res.trades = T.length; fs.writeFileSync(path.join(__dirname, OUTF), JSON.stringify(res));
const f = (x, d = 3) => x == null ? "—" : typeof x === "number" ? x.toFixed(d) : x;
for (const r of res.rows) if (r.sym === "ALL" || r.h0.n >= 30) console.log(r.sym.padEnd(6), r.group.padEnd(5), r.key.padEnd(5), r.mode.padEnd(7), ["h1", "h2"].map(h => `${h}: n=${r[h].n} exp=${f(r[h].exp)} [${f(r[h].ciLo)},${f(r[h].ciHi)}] PF=${f(r[h].pf, 2)} win=${f(r[h].win, 2)} rand=${f(r[h].rand)} p=${f(r[h].randP, 2)} gross=${f(r[h].gross)}`).join(" | "), r.pass ? "PASS" : "fail");
console.log("PASS count:", res.rows.filter(r => r.pass).length, "of", res.rows.length, "tests"); console.log(JSON.stringify(nSig));
