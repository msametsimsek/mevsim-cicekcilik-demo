# Mevsim Çiçekçilik — Megriva v2.1 / frontend prototipi

Atelier Pétale teması üzerinden hazırlanmış Türkçe butik çiçekçi mağazası ve bağımsız görünümlü yönetim paneli. Orijinal tema, fotoğraf ve font lisansları korunmuştur.

## Çalıştırma
Node.js 22 ve npm ile proje kökünde:

```sh
npm install
npm run dev
```

Vite'ın gösterdiği adresi açın (varsayılan port 5173). Mağaza `/#/`, yönetim paneli `/#/admin`. İki arayüz aynı uygulama ve origin içindedir, ayrı sayfa düzenleri kullanır. Panel kodu lazy-load edilir.

```sh
npm run test:demo
npm run build
npm run preview
```

## Demo senaryosu
1. Panelden ürün veya kategori ekleyin, düzenleyin ya da silin.
2. Mağazayı aynı tarayıcı ve origin üzerinde açın; katalog değişikliklerini kontrol edin.
3. Ürün sepete ekleyin. Yalnızca kurgu ad, telefon ve adresle teslimat bilgilerini doldurun.
4. Özeti hazırlayın ve siparişi onaylayın. Sipariş numarası ve maskeli havale bilgileri gösterilir.
5. Panelde Siparişler bölümünde detayları açın. Demo ödemesini onaylayın, siparişi hazırlık ve teslimat adımlarından geçirin.
6. Eski sipariş satırları ürün adı ve fiyatının o anki kopyasını içerir. Panelden ürün silinse bile geçmiş siparişler değişmez.

## Yapı
- `src/pages` / `src/components`: mevcut mağaza ve yeni sipariş akışı.
- `src/admin`: ayrı panel düzeni, sipariş/ödeme, katalog, teslimat ve ayarlar ekranları.
- `src/demo/types.ts`: yerel frontend veri tipleri (API DTO değildir).
- `src/demo/store.ts`: yerel demo veri deposu ve sipariş kuralları; gerçek servisin yerine geçmez.
- `src/components/catalog.tsx`: başlangıç kataloğu, kategori, renk ve teslimat örnekleri.
- `docs/backend-handoff.md`: backend geliştiricisine aktarım notları.

## Önemli sınırlar
Bu paket canlı kullanıma hazır değildir. Yönetim panelinde gerçek kimlik doğrulama veya yetkilendirme yoktur. Veriler localStorage'da aynı tarayıcıya özel saklanır; farklı telefon/bilgisayarlarla paylaşılmaz, tarayıcı silinirse kaybolur. Gerçek müşteri veya banka bilgisi girmeyin. IBAN bilinçli olarak maskelenmiştir, para göndermeyin. Gerçek API, veritabanı, güvenli yönetici oturumu ve banka onayı backend sözleşmesiyle eklenecek. Görseller demo için yerel dosya veya 300 KB sınırında data URL olarak kaydedilir; üretimde dosya yükleme servisi gereklidir. Birden fazla eşzamanlı sekmede işlem yaparken yerel depolama atomik işlem garantisi sağlamaz. Önceki demo sepeti v2 ile sıfırlanır. Buket modülü kaldırılmıştır. WhatsApp yalnızca ayrı organizasyon/iletişim formunda, işletme numarası tanımlanırsa kullanılabilir; sipariş akışında yoktur.

## v2.1 — Banka hesapları ve içerik yönetimi
- `/#/admin/ayarlar`: birden fazla örnek banka hesabı ekle, düzenle, kaldır veya pasife al. Kaydetmeden mağazaya yansımaz.
- Sipariş özetinde aktif banka seçilir. Sipariş onayından sonra seçilen bankanın o anki bilgileri gösterilir. Silinen/pasif bankalar yeni siparişte kullanılamaz; aktif banka yoksa yeni sipariş alınmaz. Geçmiş siparişlerin banka bilgileri korunur.
- `/#/admin/icerikler`: birden fazla üst duyuru ekle, düzenle, sırala, aç/kapat. Aktif duyurular beş saniyede bir değişir; hareket azaltma tercihi veya duraklatma otomatik döngüyü kapatır.
- Kampanyaları banner veya popup olarak düzenle, yayınla ve sırala. Tüm aktif banner'lar, ilk aktif popup ana sayfada gösterilir. Popup kapatıldıktan sonra aynı sekme oturumunda aynı sürüm tekrar gösterilmez; içerik değişirse tekrar gösterilebilir. Sipariş ekranında popup açılmaz. Kampanya butonu iç sayfalara yönlendirilir; otomatik fiyat indirimi uygulamaz.
- v2 localStorage anahtarı korunur; mevcut tek banka verisi çoklu hesap modeline taşınır, önceki ürün ve sipariş kayıtları korunur. Aynı origin gerekir.

## Test durumu
`npm run test:demo` ile eski ve yeni depo kuralları simüle edilmiş tarayıcı depolamasında kontrol edilir. TS/TSX sözdizimi kontrolü gerçek TypeScript tip kontrolü değildir. Gerçek build ve tarayıcı testlerini yerelde yapın.

## İşletme kimliği
İletişim ve marka bilgileri `src/site.ts` içinde. Demo ürünleri, ödeme maskesi, sipariş numaraları ve storage anahtarları korunur. Gerçek içerik ve teslimat şartları işletme onayından sonra yayına alınmalıdır.
