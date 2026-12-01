/* MERMER 6 — HABER tab wiring (ANALİZ | HABER). Nothing in the analysis screen changes; HABER only shows news + price reactions. Storage prefix "m6:". */
"use strict";
(function (){
if (typeof window === "undefined" || typeof document === "undefined" || !window.HABER) return;
const COINS = ["BLESS", "EVAA", "AKE", "BTW", "RIVER", "FIGHT"], sec = document.getElementById("haber"), bs = Array.prototype.slice.call(document.querySelectorAll("#tabs button")); let H = null;
function show(t){ const on = t === "h"; document.body.classList.toggle("hbon", on); sec.hidden = !on; bs.forEach(b => b.classList.toggle("on", b.getAttribute("data-t") === t));
  try { localStorage.setItem("m6:tab", t); } catch(e){}
  if (on && !H) H = window.HABER.mount(sec, { storage: localStorage, prefix: "m6:", coins: () => COINS }); else if (on && H) H.refresh(false); }
bs.forEach(b => b.addEventListener("click", () => show(b.getAttribute("data-t"))));
let t0 = "a"; try { t0 = localStorage.getItem("m6:tab") === "h" ? "h" : "a"; } catch(e){} show(t0);
})();
