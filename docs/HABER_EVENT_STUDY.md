# HABER — olay çalışması (event study)

Veri tarihi: 2026-12-01. BTCUSDT (Binance USDⓈ-M) 5 dk mum, 2021-01-01 → 2026-12-01 (622290 mum). Maliyet (yön testi): 0.12% gidiş-dönüş.

**Soru 1 (oynaklık):** haber/makro olayından sonra BTC, aynı saat diliminde rastgele seçilmiş kontrol anlarından daha mı çok hareket ediyor? **Soru 2 (yön):** yönü bilinmeyen bir olayda, ilk 5 dk mumu takip (follow) ya da tersine (fade) işlem, maliyet sonrası para kazandırıyor mu?

## Metot
- p0 = olaydan sonraki ilk 5 dk mumun AÇILIŞI (gerçekçi giriş); ufuklar 15dk / 1sa / 4sa (kapanışlar). Kapanmamış mum hiç kullanılmaz.
- Kontrol: makroda aynı ET saati, Trump gönderilerinde aynı UTC saati; aynı hafta içi/sonu sınıfı; olaydan ±60 gün içinde 20 rastgele gün; o gün makro olay yok.
- Oynaklık oranı = ortalama |getiri| (olay) / ortalama |getiri| (eşleşmiş kontrol). Eşleşmiş bootstrap, %99,86 GA (0,05/36 Bonferroni: 4+3 sınıf × 3 ufuk × 2 yön).
- GEÇER (oynaklık): n≥20, GA alt sınırı >1 VE iki kronolojik yarıda da oran >1. GEÇER (yön): n≥30, ort>0, GA alt sınırı>0, iki yarı >0 ve kontrolden iyi.
- Trump: trumpstruth.org arşivi (34 898 gönderi, 2022-02 → bugün), uygulamadaki AYNI `tagText()` ile sınıflandı; aynı sınıfta önceki gönderiden <4 sa sonrakiler ve makro yayından -1sa/+4sa içindekiler atıldı (örtüşmeyen pencereler).

## Sonuç

| sınıf | n | 15dk ×oran | 1sa ×oran [GA] | 4sa ×oran | oynaklık | yön (follow/fade 1sa ort, net) | yön |
|---|---|---|---|---|---|---|---|
| Fed faiz kararı (FOMC) | 47 | ×4.02 | ×2.89 [1.95, 3.96] | ×2.62 | **kanıtlandı** | -0.228% / -0.012% | kanıtlanmadı |
| Enflasyon (CPI) | 70 | ×4.40 | ×2.97 [1.92, 4.29] | ×1.54 | **kanıtlandı** | 0.185% / -0.425% | kanıtlanmadı |
| İstihdam (NFP) | 70 | ×2.57 | ×1.67 [1.13, 2.31] | ×1.06 | **kanıtlandı** | -0.184% / -0.056% | kanıtlanmadı |
| Trump (piyasa ilgili, hepsi) | 1186 | ×1.08 | ×0.99 [0.89, 1.09] | ×1.02 | kanıtlanmadı | -0.120% / -0.120% | kanıtlanmadı |
| Trump · kripto | 102 | ×1.02 | ×1.03 [0.67, 1.62] | ×1.02 | kanıtlanmadı | -0.065% / -0.175% | kanıtlanmadı |
| Trump · tarife/Çin/ticaret | 546 | ×1.05 | ×1.02 [0.87, 1.20] | ×1.00 | kanıtlanmadı | -0.102% / -0.138% | kanıtlanmadı |
| Trump · Fed/faiz/ekonomi | 720 | ×1.07 | ×0.96 [0.85, 1.08] | ×1.03 | kanıtlanmadı | -0.141% / -0.099% | kanıtlanmadı |

## Okuma
- **FOMC, CPI, NFP:** yayından sonra BTC oynaklığı kontrole göre belirgin artıyor (en çok ilk 15 dk–1 sa) — bu bir **oynaklık** bulgusudur, yön bulgusu DEĞİLDİR. İlk 5 dk mumu takip etmek de tersine çevirmek de maliyet sonrası kazandırmadı.
- **Trump gönderileri (kripto / tarife / Fed anahtar kelimeleri):** BTC oynaklığında ölçülebilir artış YOK (oran ≈1, GA 1'i içeriyor); yönde de kanıt yok. Tek tek gönderiler hareket ettirmiş olabilir; ama tüm sınıf olarak ölçülebilir bir ortalama etki bulunamadı.
- **Ölçülemeyen (geçmiş veri yok → etiket 'kanıtlanmadı'):** Elon (X) gönderileri; CoinDesk/Cointelegraph/Decrypt/The Block başlıkları; Binance listeleme/delist duyuruları; SEC/ETF/hack haber türleri; Fed basın bildirileri (takvim dışı); GDELT haberleri. Uygulama bunları cihazda ileri kayıtla biriktirir (BTC 15dk/1sa/4sa tepkisi), kanıt sayılmaz.
- Uyarılar: anahtar kelime sınıflaması kabadır (duygu/yön yok); olay saati Trump için gönderi zamanıdır (haber sızıntısı/önceden fiyatlanma ölçülmez); sınıf başına tek varlık (BTC); geçmiş test gelecek için garanti değildir.

## Yeniden üretme
`tools/crawl_trump.py` (arşiv) · `tools/klines.js` (BTC 5dk) · `tools/mkfomc.py` + `tools/mkbls.py` + `tools/mkcal.py` (resmî takvim; BLS sayfaları bls.gov/schedule/<yıl>/home.htm) · `node tools/study.js <veri>` · `node tools/mkdata.js <veri>`.
