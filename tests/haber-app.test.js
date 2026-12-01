/* MERMER 6 — HABER integration checks (module tests are in tests/haber.test.js) */
const assert = require("assert"), fs = require("fs"), path = require("path"), R = p => path.join(__dirname, "..", p), rd = p => fs.readFileSync(R(p), "utf8"); let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const html = rd("index.html"), boot = rd("haber-boot.js"), css = rd("m6.css");
ok(JSON.parse(rd("package.json")).version === "1.1.1" && /MERMER 6 v1\.1\.1/.test(rd("js/app.js")), "version 1.1.1");
ok(/connect-src https:\/\/fapi\.binance\.com wss:\/\/fstream\.binance\.com https:\/\/api\.rss2json\.com https:\/\/www\.binance\.com https:\/\/api\.gdeltproject\.org https:\/\/translate\.googleapis\.com https:\/\/api\.mymemory\.translated\.net;/.test(html), "CSP: exactly the 5 new GET origins added (news ×3, translation ×2)");
ok(/script-src 'self'/.test(html) && /style-src 'self';/.test(html) && !/unsafe-inline|unsafe-eval/.test(html), "CSP stays strict");
for (const f of ["haber.js", "haber-data.js", "haber-boot.js", "haber.css"]) ok(fs.existsSync(R(f)) && html.includes(f), f + " shipped + referenced");
ok(html.indexOf("haber-data.js") < html.indexOf('haber.js?') && html.indexOf('haber.js?') < html.indexOf("haber-boot.js"), "load order data → module → boot");
ok(/prefix: "m6:"/.test(boot) && !/localStorage\.(set|get)Item\("(?!m6:)/.test(boot), "boot uses the m6: prefix only");
ok(["BLESS", "EVAA", "AKE", "BTW", "RIVER", "FIGHT"].every(c => boot.includes('"' + c + '"')), "the 6 coins are the highlighted set");
ok(!/HABER|haber/.test(rd("js/app.js").replace(/MERMER 6 v1\.1\.1/, "")) && !/HABER|haber/.test(rd("js/core.js") + rd("js/modes.js") + rd("js/ind.js")), "analysis engine / app.js untouched by HABER (no coupling)");
ok(/body\.hbon #cards/.test(css) && /#haber\[hidden\]/.test(css), "tab CSS present");
ok(!/style="/.test(require("../haber.js").html.toString()) , "module renders no inline style attributes (style-src 'self')");
// translation: keyless endpoints only, nothing secret in the shipped HABER files
{ const all = ["haber.js", "haber-boot.js", "haber-data.js"].map(f => rd(f)).join("\n"); ok(/translate\.googleapis\.com\/translate_a\/single\?client=gtx/.test(all) && /api\.mymemory\.translated\.net\/get/.test(all), "translation endpoints present");
  ok(!/[?&](?:key|api_key|apikey|token|de)=|Bearer |AIza[0-9A-Za-z_-]{20,}/i.test(all), "no translation key / token / email param anywhere"); }
console.log("haber-app.test.js: " + n + " checks passed");
