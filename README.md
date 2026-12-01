# MERMER 6

Yalnızca **BLESS · EVAA · AKE · BTW · RIVER · FIGHT** (Binance USDⓈ-M perpetual) için tek ekranlı analiz. Emir, cüzdan, API anahtarı, sunucu yok. Türkçe arayüz, 15dk kapalı mumlar.

- Modlar (kartın içinde sekme): LONG · SHORT · SQUEEZE · GRID · SCALP. Her biri 6 coinde ayrı ayrı geçmiş testten geçmeden sonuç göstermez (kart: BEKLE + kanıtlanmadı). Test: `docs/BACKTEST.md`.
- "Ham sinyal (kanıtlanmadı)" anahtarı (varsayılan kapalı) motorun ham yönünü açıkça etiketli gösterir.
- İleri test defteri: telefonda (`m6:` localStorage), her kurulumu kaydeder, TP/SL/zaman aşımıyla otomatik çözer, coin başına isabet oranı.
- Motor: MERMER PRO çekirdeği (`js/core.js`, `js/ind.js`) + `js/modes.js`. Canlı = test edilen kod.
- `npm test` (24 test) · `node tools/fetch.js && node tools/bt.js && node tools/mkvalid.js && node tools/report.js` ile yeniden üretilir.
