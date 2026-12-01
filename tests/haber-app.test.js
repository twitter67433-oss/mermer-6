/* MERMER 6 — HABER integration checks (module tests are in tests/haber.test.js) */
const assert = require("assert"), fs = require("fs"), path = require("path"), R = p => path.join(__dirname, "..", p), rd = p => fs.readFileSync(R(p), "utf8"); let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const html = rd("index.html"), boot = rd("haber-boot.js"), css = rd("m6.css");
ok(JSON.parse(rd("package.json")).version === "1.1.0" && /MERMER 6 v1\.1\.0/.test(rd("js/app.js")), "version 1.1.0");
ok(/connect-src https:\/\/fapi\.binance\.com wss:\/\/fstream\.binance\.com https:\/\/api\.rss2json\.com https:\/\/www\.binance\.com https:\/\/api\.gdeltproject\.org;/.test(html), "CSP: exactly the 3 new GET origins added");
ok(/script-src 'self'/.test(html) && /style-src 'self';/.test(html) && !/unsafe-inline|unsafe-eval/.test(html), "CSP stays strict");
for (const f of ["haber.js", "haber-data.js", "haber-boot.js", "haber.css"]) ok(fs.existsSync(R(f)) && html.includes(f), f + " shipped + referenced");
ok(html.indexOf("haber-data.js") < html.indexOf('haber.js?') && html.indexOf('haber.js?') < html.indexOf("haber-boot.js"), "load order data → module → boot");
ok(/prefix: "m6:"/.test(boot) && !/localStorage\.(set|get)Item\("(?!m6:)/.test(boot), "boot uses the m6: prefix only");
ok(["BLESS", "EVAA", "AKE", "BTW", "RIVER", "FIGHT"].every(c => boot.includes('"' + c + '"')), "the 6 coins are the highlighted set");
ok(!/HABER|haber/.test(rd("js/app.js").replace(/MERMER 6 v1\.1\.0/, "")) && !/HABER|haber/.test(rd("js/core.js") + rd("js/modes.js") + rd("js/ind.js")), "analysis engine / app.js untouched by HABER (no coupling)");
ok(/body\.hbon #cards/.test(css) && /#haber\[hidden\]/.test(css), "tab CSS present");
ok(!/style="/.test(require("../haber.js").html.toString()) , "module renders no inline style attributes (style-src 'self')");
console.log("haber-app.test.js: " + n + " checks passed");
