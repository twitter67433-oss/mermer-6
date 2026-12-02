/* MERMER 6 — six coins, one screen. Public Binance USDⓈ-M GET + forceOrder WebSocket only. No API keys, no orders, no wallet: this app cannot trade.
   Default (v1.1.2): the "Ham sinyal" switch is ON, so the card shows the raw engine's LONG / SHORT / GRID on the last closed 15m candle (tagged "kanıtlanmadı").
   Switching it OFF restores the old tested-only mode: LONG/SHORT only if tools/bt.js marked that mode validated for that coin; otherwise BEKLE.
   BEKLE also when no setup is firing. Signals never place an order. Storage keys: "m6:" prefix. */
"use strict";
(function (){
if (typeof window === "undefined" || typeof document === "undefined") return;
const M = window.M6M, V = window.M6V || { status: {}, rows: [], cov: {} }, FA = "https://fapi.binance.com", M15 = 900000;
const COINS = ["BLESS", "EVAA", "AKE", "BTW", "RIVER", "FIGHT"], SYM = c => c + "USDT", GR = ["LONG", "SHORT", "SQZ", "GRID", "SCALP"];
const GL = { LONG: "LONG", SHORT: "SHORT", SQZ: "SQUEEZE", GRID: "GRID", SCALP: "SCALP" };
const $ = s => document.querySelector(s), esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fin = x => typeof x === "number" && isFinite(x);
const K = { cfg: "m6:cfg", log: "m6:flog", scan: "m6:scan" };
const ld = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch(e){ return d; } }, sv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} };
let cfg = Object.assign({ raw: true, open: null, tab: {}, balance: 1000, lev: 3 }, ld(K.cfg, {})), LOG = ld(K.log, []), SCAN = ld(K.scan, {});
if (!cfg.rawOn1112){ cfg.raw = true; cfg.rawOn1112 = 1; sv(K.cfg, cfg); }
const S = { A: {}, err: {}, liq: {}, lastLoad: 0, loading: false, ws: null };
const tzt = t => new Date(t).toLocaleTimeString("tr-TR", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" });
const tzd = t => new Date(t).toLocaleString("tr-TR", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const px = v => !fin(v) ? "—" : v >= 1000 ? v.toFixed(2) : v >= 1 ? v.toFixed(4) : v >= 0.01 ? v.toFixed(5) : v.toPrecision(4);
const pc = (v, d = 2) => !fin(v) ? "—" : (v >= 0 ? "+" : "") + (v*100).toFixed(d) + "%";
const cls = v => !fin(v) ? "" : v >= 0 ? "up" : "dn";
async function j(p){ const r = await fetch(FA + p, { cache: "no-store" }); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }
const kb = a => { const now = Date.now(); return a.filter(x => +x[6] < now).map(x => ({ t: +x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5], qv: +x[7], tb: +x[10] })); };
const stat = (g, sym) => (V.status && V.status[SYM(sym)] && V.status[SYM(sym)][g]) || { active: false, by: [] };
const isAct = (g, sym, key) => { const s = stat(g, sym); return s.active && s.by.some(b => b.key === key); };
/* ---------- analysis of one coin at the last CLOSED 15m bar ---------- */
function analyse(sym, bars, fr, extra){
  const P = M.prepare(bars, { fr, liqMin: V.liqMin || 1e6 }), i = P.n - 1, ev = M.evalAt(P, i), em = M.evalModes(P, i), c = P.c;
  const chg = { m15: c[i]/c[i - 1] - 1, h1: c[i]/c[i - 4] - 1, h4: c[i]/c[i - 16] - 1 };
  const cands = { LONG: ev.cands.filter(x => x.dir > 0), SHORT: ev.cands.filter(x => x.dir < 0), SQZ: em.cands.filter(x => x.key === "SQZ"), SCALP: em.cands.filter(x => x.key !== "SQZ"), GRID: [] };
  return Object.assign({ sym, P, i, ev, em, chg, cands, closeT: bars[i].t + M15 }, extra); }
/* result per mode: official (validated for this coin) / raw (unproven) / none */
function modeState(A, g){
  if (g === "GRID"){ const gp = A.em.grid, act = stat("GRID", A.sym).active; return { g, act: act && gp && gp.suitable, raw: !!(gp && gp.suitable), grid: gp, official: act && gp && gp.suitable ? [gp] : [], rawList: gp && gp.suitable ? [gp] : [] }; }
  const L = A.cands[g], off = L.filter(x => isAct(g, A.sym, x.key)); return { g, act: off.length > 0, raw: L.length > 0, official: off, rawList: L }; }
function bestCand(A, officialOnly){
  const out = [];
  for (const g of ["LONG", "SHORT", "SQZ", "SCALP"]){ const ms = modeState(A, g), L = officialOnly ? ms.official : ms.rawList;
    for (const cd of L) out.push({ g, cd, score: (cd.pro || 0) - (cd.con || 0) }); }
  if (out.length){ out.sort((a, b) => b.score - a.score); return out[0]; }
  const ms = modeState(A, "GRID"); if (officialOnly ? ms.act : ms.raw) return { g: "GRID", cd: ms.grid, score: 0 }; return null; }
function verdict(A){ // single clear result per coin: official first; in raw mode the best firing setup; else BEKLE
  const hit = bestCand(A, true) || (cfg.raw ? bestCand(A, false) : null);
  if (!hit) return { cls: "W", t: "BEKLE", sub: cfg.raw ? "kurulum yok" : "kanıtlanmadı" };
  const { g, cd } = hit, proven = !!(g === "GRID" ? stat("GRID", A.sym).active && cd && cd.suitable : isAct(g, A.sym, cd.key));
  const sub = proven ? "doğrulandı" : "kanıtlanmadı";
  if (g === "GRID") return { cls: "G", t: "GRID UYGUN", sub, cd, g, proven };
  return { cls: cd.dir > 0 ? "L" : "S", t: (g === "SQZ" ? "SQUEEZE " : g === "SCALP" ? "SCALP " : "") + (cd.dir > 0 ? "LONG" : "SHORT"), sub, cd, g, proven }; }
function sigLine(A, v){ if (!v.cd) return ""; if (v.g === "GRID"){ const r = bestRow("GRID", A.sym), gp = v.cd; return "aralık " + px(gp.lo) + "–" + px(gp.hi) + " · " + gp.n + " hücre" + (r ? " · " + btShort(r) : ""); }
  const cd = v.cd, r = bestRow(v.g, A.sym), tp = cd.tp1 != null ? cd.tp1 : cd.tp;
  return "giriş " + px(cd.entry) + " · stop " + px(cd.stop) + " · TP " + px(tp) + (r ? " · " + btShort(r) : ""); }
function btShort(r){ if (!r) return "test: örnek yok"; const n = (r.h1.n || 0) + (r.h2.n || 0), w1 = r.h1.win, w2 = r.h2.win, e1 = r.h1.exp, e2 = r.h2.exp;
  const win = n && fin(w1) && fin(w2) ? (w1*r.h1.n + w2*r.h2.n)/n : (fin(w1) ? w1 : w2), exp = n && fin(e1) && fin(e2) ? (e1*r.h1.n + e2*r.h2.n)/n : (fin(e1) ? e1 : e2);
  return "test n=" + n + (fin(win) ? " · isabet " + (win*100).toFixed(0) + "%" : "") + (fin(exp) ? " · ort " + exp.toFixed(2) + "R" : ""); }
/* ---------- forward log: every raw setup is recorded and auto-resolved (TP / SL / timeout); hit rate per coin ---------- */
function logSetups(A, backfillFrom){
  const P = A.P, from = Math.max(100, backfillFrom), sym = A.sym; let ch = false;
  for (let i = from; i < P.n; i++){ const ev = i === P.i ? A.ev : M.evalAt(P, i), em = i === P.i ? A.em : M.evalModes(P, i), t = P.b[i].t + M15;
    const add = (g, cd) => { const id = sym + "|" + g + "|" + cd.key + "|" + t; if (LOG.some(e => e.id === id)) return; LOG.push({ id, sym, g, key: cd.key, dir: cd.dir || 0, t, entry: cd.entry ?? cd.c, stop: cd.stop ?? null, tp: cd.tp ?? null, tpR: cd.tpR ?? null, timeout: cd.timeout ?? null,
        plan: g === "GRID" ? { lo: cd.lo, hi: cd.hi, n: cd.n, c: cd.c, fee: cd.fee, net: cd.net } : null, act: g === "GRID" ? isAct("GRID", sym, "GRID") : isAct(g, sym, cd.key), bf: i < P.i, res: null, done: false }); ch = true; };
    for (const cd of ev.cands) add(cd.dir > 0 ? "LONG" : "SHORT", cd);
    for (const cd of em.cands) add(cd.key === "SQZ" ? "SQZ" : "SCALP", cd);
    if (em.grid && em.grid.suitable) add("GRID", Object.assign({ key: "GRID", entry: em.grid.c }, em.grid)); }
  if (LOG.length > 3000) LOG = LOG.slice(-3000); if (ch) sv(K.log, LOG); }
function resolveLog(A){ const P = A.P; let ch = false; const now = Date.now();
  for (const e of LOG){ if (e.done || e.sym !== A.sym) continue; const i = P.b.findIndex(x => x.t + M15 === e.t);
    if (i < 0){ if (now - e.t > 4*864e5){ e.done = true; e.expired = true; ch = true; } continue; } let r = null;
    if (e.g === "GRID") r = M.simGrid(P, i, Object.assign({}, e.plan)); else if (e.g === "SCALP") r = M.simScalp(P, i, { dir: e.dir, stop: e.stop, tp: e.tp, tpR: e.tpR, timeout: e.timeout });
    else r = M.simTrade(P, i, { dir: e.dir, entry: e.entry, stop: e.stop }, "MKT");
    if (!r || r.open) continue; e.res = r.fill ? { out: r.out, netR: +r.netR.toFixed(3) } : { out: "DOLMADI" }; e.done = true; ch = true; }
  if (ch) sv(K.log, LOG); }
function hitRate(sym){ const L = LOG.filter(e => e.sym === sym && e.done && e.res && e.res.out !== "DOLMADI"); const f = a => ({ n: a.length, hit: a.length ? a.filter(e => e.res.netR > 0).length/a.length : null, avg: a.length ? a.reduce((s, e) => s + e.res.netR, 0)/a.length : null });
  return { all: f(L), act: f(L.filter(e => e.act)), open: LOG.filter(e => e.sym === sym && !e.done).length }; }
/* ---------- data ---------- */
async function loadCoin(c){ const sym = SYM(c);
  const [k, fr, pi, oi, oh] = await Promise.all([j(`/fapi/v1/klines?symbol=${sym}&interval=15m&limit=1500`), j(`/fapi/v1/fundingRate?symbol=${sym}&limit=120`), j(`/fapi/v1/premiumIndex?symbol=${sym}`), j(`/fapi/v1/openInterest?symbol=${sym}`).catch(() => null), j(`/futures/data/openInterestHist?symbol=${sym}&period=15m&limit=17`).catch(() => [])]);
  const bars = kb(k); if (bars.length < 900) throw new Error("az veri (" + bars.length + " mum)");
  const frs = fr.map(x => [+x.fundingTime, +x.fundingRate]); const hv = (oh || []).map(x => +x.sumOpenInterestValue);
  const oiD = hv.length >= 17 ? { d1h: hv[hv.length - 1]/hv[hv.length - 5] - 1, d4h: hv[hv.length - 1]/hv[0] - 1 } : null;
  const A = analyse(c, bars, frs, { mark: +pi.markPrice, frNow: +pi.lastFundingRate, frNext: +pi.nextFundingTime, oi: oi ? +oi.openInterest : null, oiD, price: +pi.markPrice });
  const last = SCAN[c]; logSetups(A, last == null ? A.i : Math.max(A.i - 400, last + 1)); SCAN[c] = A.i; sv(K.scan, SCAN); resolveLog(A); return A; }
async function loadAll(){ if (S.loading) return; S.loading = true; $("#stat").textContent = "güncelleniyor…";
  await Promise.all(COINS.map(async c => { try { S.A[c] = await loadCoin(c); S.err[c] = null; } catch(e){ S.err[c] = (e && e.message) || String(e); } }));
  S.lastLoad = Date.now(); S.loading = false; render(); }
async function livePrices(){ try { const a = await j("/fapi/v1/ticker/price"); for (const c of COINS){ const x = a.find(y => y.symbol === SYM(c)); if (x && S.A[c]) S.A[c].price = +x.price; } paintPrices(); } catch(e){} }
function ws(){ try { const u = "wss://fstream.binance.com/stream?streams=" + COINS.map(c => SYM(c).toLowerCase() + "@forceOrder").join("/"); const w = new WebSocket(u); S.ws = w;
    w.onmessage = e => { try { const o = JSON.parse(e.data).data.o; const c = o.s.replace("USDT", ""); const v = +o.ap*+o.z || +o.p*+o.q; (S.liq[c] = S.liq[c] || []).push({ t: Date.now(), side: o.S, usd: v }); S.liq[c] = S.liq[c].filter(x => Date.now() - x.t < 3600e3); } catch(x){} };
    w.onclose = () => { setTimeout(ws, 15000); }; w.onerror = () => { try { w.close(); } catch(x){} }; } catch(e){} }
/* ---------- rendering ---------- */
function bestRow(g, c){ const R = (V.rows || []).filter(r => r.sym === SYM(c) && r.group === g && r.h1.n + r.h2.n > 0); if (!R.length) return null; const sc = r => Math.min(r.h1.n >= 5 ? r.h1.exp : -9, r.h2.n >= 5 ? r.h2.exp : -9); return R.sort((a, b) => sc(b) - sc(a))[0]; }
const rowTxt = r => !r ? "test: sinyal yok / örnek yok" : `${r.key}/${r.mode}: H1 n=${r.h1.n} E=${r.h1.exp == null ? "—" : r.h1.exp.toFixed(2)}R · H2 n=${r.h2.n} E=${r.h2.exp == null ? "—" : r.h2.exp.toFixed(2)}R · rastgele ${r.h1.rand == null ? "—" : r.h1.rand.toFixed(2)}/${r.h2.rand == null ? "—" : r.h2.rand.toFixed(2)}`;
function levels(cd, A, g){ const d = cd.dir, bal = +cfg.balance || 1000, sz = M.size({ balance: bal, entry: cd.entry, stop: cd.stop, maxLev: 5 }); const R = Math.abs(cd.entry - cd.stop);
  let h = `<div class="kv"><span>Giriş (15dk kapanış)</span><b>${px(cd.entry)}</b><span>Stop</span><b>${px(cd.stop)} (${pc(-d*R/cd.entry)})</b>`;
  h += g === "SCALP" && cd.tp != null && cd.key === "SC1" ? `<span>Hedef (VWAP)</span><b>${px(cd.tp)}</b>` : `<span>TP1 (1R, yarısı + stop başa)</span><b>${px(cd.tp1)}</b><span>TP2 (${(cd.tpR || 2)}R)</span><b>${px(cd.tp2)}</b>`;
  h += `<span>RR</span><b>1 : ${(cd.rr || cd.tpR || 2).toFixed(1)}</b><span>Geçersizlik</span><b>${esc(cd.inv)}</b>`;
  h += sz.ok ? `<span>%1 risk · bakiye $${bal}</span><b>$${sz.notional.toFixed(0)} pozisyon · ${sz.lev}× · likidasyon ${px(sz.liq)}</b>` : `<span>Pozisyon</span><b>${esc(sz.why.join(", "))}</b>`; h += "</div>";
  h += `<ul class="ev">${cd.why.map(x => `<li>${esc(x)}</li>`).join("")}<li>ailelerden lehte ${cd.pro ?? "—"} / aleyhte ${cd.con ?? "—"} (trend/momentum/akış/fonlama/yapı)</li></ul>`; return h; }
function famLines(A){ const f = A.ev.fam, dn = d => d > 0 ? "yukarı" : d < 0 ? "aşağı" : "nötr"; return `<ul class="ev"><li>rejim: <b>${esc(A.ev.rg.r)}</b>${A.ev.rg.why ? " (" + esc(A.ev.rg.why) + ")" : ""}</li><li>trend ${dn(f.trend.d)} · momentum ${dn(f.mom.d)} · akış ${dn(f.flow.d)} · yapı ${esc(f.str.label)}</li></ul>`; }
function fundOi(A){ const lq = (S.liq[A.sym] || []), shortLiq = lq.filter(x => x.side === "BUY").reduce((s, x) => s + x.usd, 0), longLiq = lq.filter(x => x.side === "SELL").reduce((s, x) => s + x.usd, 0);
  return `<div class="kv"><span>Fonlama (son / sonraki ${tzt(A.frNext)})</span><b>${fin(A.frNow) ? (A.frNow*100).toFixed(4) + "%" : "—"}</b><span>Açık pozisyon (OI)</span><b>${fin(A.oi) ? (A.oi*A.mark/1e6).toFixed(1) + " M$" : "—"}${A.oiD ? ` · 1s ${pc(A.oiD.d1h, 1)} · 4s ${pc(A.oiD.d4h, 1)}` : ""}</b><span>Tasfiye (canlı, son 1s)</span><b>short ${(shortLiq/1e3).toFixed(0)}k$ · long ${(longLiq/1e3).toFixed(0)}k$</b></div>`; }
function gridPanel(A, ms, show){ const gp = A.em.grid; if (!gp) return `<div class="note">Grid planı hesaplanamadı (rejim: ${esc(A.ev.rg.r)}).</div>`;
  const chk = (ok, t) => `<li><span class="${ok ? "ok" : "no"}">${ok ? "✓" : "✗"}</span> ${t}</li>`, feeRT = 2*gp.fee, lev = +cfg.lev || 3, lq = M.gridLiq(gp, lev);
  let h = `<ul class="ev">${chk(gp.regOk, "yatay mı? rejim " + esc(A.ev.rg.r) + (A.ev.fam.trend.adx1h != null ? ", ADX 1s " + A.ev.fam.trend.adx1h.toFixed(0) + " (eşik <" + M.PAR.gridAdxMax + ")" : ""))}${chk(gp.mid, "fiyat aralığın orta %60'ında")}${chk(gp.costOk, "hücre aralığı ücreti karşılıyor")}</ul>`;
  h += `<div class="kv"><span>Aralık genişliği</span><b>${(gp.width*100).toFixed(1)}% (≈${(gp.width*gp.c/gp.atr).toFixed(1)} ATR)</b><span>Hücre sayısı</span><b>${gp.n}</b><span>Hücre aralığı</span><b>${(gp.spPct*100).toFixed(2)}%</b><span>Gidiş-dönüş ücret (2×0.05%)</span><b>${(feeRT*100).toFixed(2)}%</b><span>Hücre net kârı</span><b class="${cls(gp.net)}">${(gp.net*100).toFixed(2)}%</b></div>`;
  if (show) h += `<div class="kv"><span>Önerilen aralık</span><b>${px(gp.lo)} – ${px(gp.hi)}</b><span>Kaldıraç <select id="lev">${[1, 2, 3, 5, 10].map(x => `<option${x === lev ? " selected" : ""}>${x}</option>`).join("")}</select>×</span><b>likidasyon ≈ ${px(lq.liq)} (${(lq.liqPct*100).toFixed(0)}% aşağıda) ${lq.belowRange ? "· aralık altında ✓" : "· ARALIK İÇİNDE ✗"}</b><span>Güvenli kaldıraç tavanı</span><b>≈ ${lq.safeLev}×</b></div>`;
  else h += `<div class="note w">Aralık ve likidasyon mesafesi, bu mod bu coinde kanıtlanana kadar gizli (Ham sinyal kapalı).</div>`; return h; }
function sqzPanel(A, ms, show){ const f = A.ev.fam, P = A.P, i = A.i, fr = f.pos.fr, thr = M.PAR.sqzFr; const chk = (ok, t) => `<li><span class="${ok ? "ok" : "no"}">${ok ? "✓" : "✗"}</span> ${t}</li>`;
  let was = false; for (let k = i - 3; k < i; k++) if (P.e20[k] != null && P.b[k].c < P.e20[k]) was = true; const rec = was && P.c[i] > P.e20[i] && P.c[i] > P.vw[i] && P.c[i] > P.b[i].o;
  let h = `<ul class="ev">${chk(fr != null && fr <= thr, "fonlama " + (fr == null ? "—" : (fr*100).toFixed(3) + "%") + " ≤ " + (thr*100).toFixed(2) + "% (derin negatif)")}${chk(rec, "fiyat EMA20 + VWAP üstüne geri aldı")}${chk(P.vr[i] >= M.PAR.sqzVr, "hacim " + (P.vr[i] || 0).toFixed(1) + "× ≥ " + M.PAR.sqzVr)}${chk(P.d4[i] > M.PAR.sqzFlow, "taker alım akışı " + ((P.d4[i] || 0)*100).toFixed(0) + "%")}</ul>`;
  h += `<div class="note">Teyit (testte YOK, kanıtlanmadı): OI artıyor ${A.oiD ? (A.oiD.d1h > 0 ? "✓" : "✗") + " (1s " + pc(A.oiD.d1h, 1) + ")" : "—"} · canlı short tasfiyeleri aşağıda.</div>`; return h; }
function detail(A, c){ const g = cfg.tab[c] || "LONG", ms = modeState(A, g), st = stat(g, c), show = st.active || cfg.raw;
  const chips = GR.map(x => { const m = modeState(A, x); return `<button class="chip${x === g ? " on" : ""}" data-c="${c}" data-g="${x}"><i class="d ${m.act ? "a" : m.raw ? "r" : ""}"></i>${GL[x]}</button>`; }).join("");
  let h = `<div class="chips">${chips}</div>`;
  h += `<div class="note">${st.active ? '<span class="tag g">doğrulandı</span> ' : '<span class="tag">kanıtlanmadı</span> '}${esc(rowTxt(bestRow(g, c)))}</div>`;
  if (g === "GRID") h += gridPanel(A, ms, show);
  else { if (g === "SQZ") h += sqzPanel(A, ms, show);
    if (ms.rawList.length && show){ const L = (st.active ? ms.official : ms.rawList); for (const cd of L){ h += `<div class="note"><b>${cd.dir > 0 ? "LONG" : "SHORT"}</b> · ${esc(cd.name)}${isAct(g, c, cd.key) ? "" : ' <span class="tag">ham · kanıtlanmadı</span>'}</div>` + levels(cd, A, g); } }
    else if (ms.rawList.length) h += `<div class="note w">Şu an bir kurulum var ama bu mod bu coinde kanıtlanmadığı için gizli (Ham sinyal kapalı).</div>`;
    else h += `<div class="note">Şu an kurulum yok.</div>`;
    if (g === "SCALP") h += `<div class="note">5dk ölçeği test edilmedi (kanıtlanmadı).</div>`; }
  h += famLines(A) + fundOi(A);
  const hr = hitRate(A.sym); h += `<div class="note">İleri test (bu telefon): ${hr.all.n ? `${hr.all.n} çözülmüş · isabet ${(hr.all.hit*100).toFixed(0)}% · ort ${hr.all.avg.toFixed(2)}R` : "henüz çözülmüş kayıt yok"}${hr.open ? ` · ${hr.open} açık` : ""}</div>`; return h; }
function card(c){ const A = S.A[c]; if (!A) return `<div class="card"><div class="top"><div class="sym">${c}<small>USDT</small></div><div class="pill W">veri yok<small>${esc(S.err[c] || "yükleniyor")}</small></div></div></div>`;
  const v = verdict(A), open = cfg.open === c;
  return `<div class="card${open ? " open" : ""}" data-c="${c}"><button class="top" data-top="${c}"><div><div class="sym">${c}<small>USDT·PERP</small></div><div class="px" data-px="${c}">${px(A.price)}</div></div>
  <div class="pill ${v.cls}">${v.t}<small>${esc(v.sub)}</small></div>
  <div class="chg"><span>15dk<b class="${cls(A.chg.m15)}">${pc(A.chg.m15)}</b></span><span>1s<b class="${cls(A.chg.h1)}">${pc(A.chg.h1)}</b></span><span>4s<b class="${cls(A.chg.h4)}">${pc(A.chg.h4)}</b></span></div>
  ${v.cd ? `<div class="sigl">${esc(sigLine(A, v))}</div>` : ""}</button><div class="det">${open ? detail(A, c) : ""}</div></div>`; }
function paintPrices(){ for (const c of COINS){ const e = document.querySelector(`[data-px="${c}"]`); if (e && S.A[c]) e.textContent = px(S.A[c].price); } }
function logSection(){ let rows = ""; for (const c of COINS){ const h = hitRate(c); rows += `<tr><td>${c}</td><td>${h.all.n}</td><td>${h.all.n ? (h.all.hit*100).toFixed(0) + "%" : "—"}</td><td>${h.all.n ? h.all.avg.toFixed(2) : "—"}</td><td>${h.act.n}</td><td>${h.open}</td></tr>`; }
  return `<h3>İleri test defteri <span class="tag">bu telefon</span></h3><table><tr><th>coin</th><th>çözülen</th><th>isabet</th><th>ort R</th><th>doğrulanmış mod</th><th>açık</th></tr>${rows}</table><div class="note">Motorun her kurulumu (kanıtlanmış ya da değil) kaydedilir; kapalı mumdan sonraki açılıştan başlayıp TP/SL/zaman aşımıyla otomatik çözülür. Tarayıcı verisi silinirse defter de silinir.</div><button class="chip" id="clr">defteri temizle</button>`; }
function valSection(){ const rows = (V.rows || []).filter(r => r.sym !== "ALL" || true); const by = {}; for (const r of rows){ if (r.sym === "ALL") continue; const k = r.sym + "|" + r.group; (by[k] = by[k] || []).push(r); }
  let t = `<tr><th>coin</th><th>mod</th><th>sonuç</th><th>en iyi (H1 / H2)</th></tr>`;
  for (const c of COINS) for (const g of GR){ const st = stat(g, c), b = bestRow(g, c); t += `<tr><td>${c}</td><td>${GL[g]}</td><td>${st.active ? '<span class="ok">geçti</span>' : "kanıtlanmadı"}</td><td>${b ? `${b.key}/${b.mode} ${b.h1.n}·${b.h1.exp == null ? "—" : b.h1.exp.toFixed(2)} / ${b.h2.n}·${b.h2.exp == null ? "—" : b.h2.exp.toFixed(2)}R` : "—"}</td></tr>`; }
  const cv = V.cov || {}; const first = Object.values(cv).map(x => x.start).sort()[0], end = Object.values(cv).map(x => x.end).sort().pop();
  return `<details><summary>Doğrulama: ${V.passes} / ${V.tests} test geçti</summary><div class="note">6 coin, listelenmeden bu yana tüm 15dk geçmişi (${first ? tzd(first) : "?"} → ${end ? tzd(end) : "?"}), iki yarı, ücret %0.05/taraf + kayma + fonlama (grid: %0.05/dolum), ${V.reps} rastgele tekrar. Geçme koşulu: iki yarıda da n≥30, beklenti>0, %95 GA alt sınırı>−0.05R, rastgele girişten iyi ve p≤0.05. Tüm modlar ve çoklu test uyarısı: ${V.tests} karşılaştırma yapıldı.</div><table>${t}</table></details>`; }
function render(){ const open = document.activeElement && document.activeElement.id === "lev"; if (open) return;
  $("#cards").innerHTML = COINS.map(card).join(""); $("#log").innerHTML = logSection(); $("#val").innerHTML = valSection();
  const ok = COINS.filter(c => S.A[c]).length, t = Object.values(S.A).map(a => a.closeT).sort().pop(); $("#stat").className = "stat" + (ok < 6 ? " err" : "");
  $("#stat").textContent = ok < 6 ? `${ok}/6 coin yüklendi — ${COINS.filter(c => !S.A[c]).map(c => c + ": " + S.err[c]).join("; ")}` : `Son kapanan 15dk mum ${t ? tzt(t) : "—"} (Berlin) · yalnız kapalı mumlar · Binance USDⓈ-M · güncelleme ${tzt(S.lastLoad)}`; }
document.addEventListener("click", e => { const t = e.target.closest("[data-top]"), ch = e.target.closest("[data-g]"), clr = e.target.closest("#clr");
  if (t){ const c = t.getAttribute("data-top"); cfg.open = cfg.open === c ? null : c; sv(K.cfg, cfg); render(); }
  else if (ch){ cfg.tab[ch.getAttribute("data-c")] = ch.getAttribute("data-g"); sv(K.cfg, cfg); render(); }
  else if (clr){ if (confirm("İleri test defteri silinsin mi?")){ LOG = []; sv(K.log, LOG); render(); } } });
document.addEventListener("change", e => { if (e.target.id === "raw"){ cfg.raw = e.target.checked; sv(K.cfg, cfg); render(); } else if (e.target.id === "lev"){ cfg.lev = +e.target.value; sv(K.cfg, cfg); render(); } });
{ const m = /open=([A-Z]+)(?:&tab=([A-Z]+))?(&raw=1)?/.exec(location.hash || ""); if (m && COINS.includes(m[1])){ cfg.open = m[1]; if (m[2] && GR.includes(m[2])) cfg.tab[m[1]] = m[2]; if (m[3]) cfg.raw = true; } }
$("#raw").checked = !!cfg.raw; $("#ver").textContent = "MERMER 6 v1.1.2 · motor: MERMER PRO çekirdeği";
loadAll(); setInterval(livePrices, 10000); setInterval(() => { const now = Date.now(); if (now - S.lastLoad > 60000 && Math.floor(now/M15) !== Math.floor(S.lastLoad/M15)) loadAll(); else if (now - S.lastLoad > 300000) loadAll(); }, 5000); ws();
window.M6 = { S, analyse, modeState, verdict, bestCand, sigLine, resolveLog, logSetups, hitRate, LOGGET: () => LOG, cfg: () => cfg };
})();
