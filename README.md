# MERMER 6

Yalnızca **BLESS · EVAA · AKE · BTW · RIVER · FIGHT** (Binance USDⓈ-M perpetual) için tek ekranlı analiz. Emir, cüzdan, API anahtarı, sunucu yok. Türkçe arayüz, 15dk kapalı mumlar.

- Modlar (kartın içinde sekme): LONG · SHORT · SQUEEZE · GRID · SCALP. Her biri 6 coinde ayrı ayrı geçmiş testten geçmeden sonuç göstermez (kart: BEKLE + kanıtlanmadı). Test: `docs/BACKTEST.md`.
- "Ham sinyal (kanıtlanmadı)" anahtarı (varsayılan kapalı) motorun ham yönünü açıkça etiketli gösterir.
- İleri test defteri: telefonda (`m6:` localStorage), her kurulumu kaydeder, TP/SL/zaman aşımıyla otomatik çözer, coin başına isabet oranı.
- Motor: MERMER PRO çekirdeği (`js/core.js`, `js/ind.js`) + `js/modes.js`. Canlı = test edilen kod.
- `npm test` (24 test) · `node tools/fetch.js && node tools/bt.js && node tools/mkvalid.js && node tools/report.js` ile yeniden üretilir.

## v1.1.0 — HABER sekmesi
Üstteki **ANALİZ | HABER** anahtarı: HABER'de kripto/makro haberler (CoinDesk, Cointelegraph, Decrypt, The Block, Fed, Binance duyuruları, Trump/Elon gönderileri), her haberden sonra BTC ve 6 coinin 15dk/1sa/4sa tepkisi, yaklaşan FOMC/CPI/NFP takvimi ve ileri kayıt. Yalnız okuma — emir yok. Etki etiketi "kanıtlanmadı" (ölçülen: FOMC/CPI/NFP oynaklığı artırıyor, yön kanıtlanmadı; Trump gönderileri ölçülebilir etki göstermedi). Ayrıntı: `docs/HABER_EVENT_STUDY.md`. Depolama: `m6:haber.*`. CSP: yalnız `api.rss2json.com`, `www.binance.com`, `api.gdeltproject.org` GET izni eklendi.

### v1.1.1 — Türkçe haber
Başlıklar otomatik Türkçeye çevrilir (Google gtx, yedek MyMemory; anahtarsız, önbellekli, **EN** ile orijinal). Etiket/etki orijinal metinden. CSP connect-src: `translate.googleapis.com`, `api.mymemory.translated.net` eklendi.

### v1.1.2 — ham sinyal varsayılan
Kartlarda varsayılan olarak ham LONG/SHORT (son kapanan 15dk mum) görünür, küçük **kanıtlanmadı** etiketi ve giriş/stop/TP + test isabet/ort R satırı ile. Anahtar kapatılınca eski yalnız-doğrulanan moda döner. Emir yok.
