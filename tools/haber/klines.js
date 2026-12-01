// BTCUSDT 5m Binance USD-M futures history → /workspace/haber-data/btc5m.json (compact [t,o,h,l,c,v])
const fs = require("fs"), OUT = "/workspace/haber-data/btc5m.json", SYM = process.argv[2] || "BTCUSDT", F = `/workspace/haber-data/${SYM.toLowerCase()}_5m.json`;
(async () => { let t = Date.UTC(2021, 0, 1), end = Date.now(), all = [];
  while (t < end) { let r; for (let k = 0; k < 5; k++) { try { r = await (await fetch(`https://fapi.binance.com/fapi/v1/klines?symbol=${SYM}&interval=5m&startTime=${t}&limit=1500`)).json(); if (Array.isArray(r)) break; } catch (e) {} await new Promise(s => setTimeout(s, 2000)); }
    if (!Array.isArray(r) || !r.length) break; for (const x of r) all.push([x[0], +x[1], +x[2], +x[3], +x[4], +x[5]]); t = r[r.length - 1][0] + 300000; if (r.length < 1500) break; await new Promise(s => setTimeout(s, 150)); }
  fs.writeFileSync(F, JSON.stringify(all)); console.log(SYM, all.length, new Date(all[0][0]).toISOString(), new Date(all[all.length - 1][0]).toISOString()); })();
