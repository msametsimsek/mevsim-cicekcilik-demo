# Mevsim Çiçekçilik — müşteri mağazası API entegrasyonu

## Kullanılan public Orval işlemleri

| Alan | İşlem |
| --- | --- |
| Ana sayfa | Category/GetList, Product/GetFeatured |
| Mağaza | Product/GetList (kategori slug, arama, renk, maksimum kuruş, sıralama, sayfa) |
| Ürün | Product/GetBySlug, Product/GetById |
| Duyuru / kampanya | Announcement/GetList, Campaign/GetList (Banner / Popup) |
| Teslimat | DeliverySetting/Get, DeliveryZone/GetList, DeliverySlot/GetList (Date, ZoneId, Mode) |
| Banka | BankAccount/GetList |
| Sipariş özeti | POST Order/Quote |
| Sipariş oluşturma | POST Order/Add + Idempotency-Key |

Dosya: `src/api/storeApi.ts`. Orval çıktısı değiştirilmedi; public çağrılarda JWT yok, credentials omit ve cache no-store. API hatasında demo kaydına düşülmez.

- Fiyatlar API'de kuruş cinsinden; ödeme öncesi kesin tutar server quote ile doğrulanır. Sepet ara toplamı ekleme anındaki fiyatı gösterir. Sunucudan farklı fiyat, QuoteExpired veya QuoteRequired yanıtı gelirse yeniden onay gerekir.
- İstemci sipariş numarası veya banka snapshot'ı üretmez. Banka seçimi listede hesap adıyla yapılır; IBAN yalnızca başarılı siparişin snapshot'ından gösterilir. Handoff HTTP 201, Swagger HTTP 200 tanımladığından her iki kod da *yalnızca* isCreated:true, reason:Created ve doğrulanabilir siparişle başarı olarak ele alınır.
- Aynı sipariş isteği sonucu belirsizse gövde ve Idempotency-Key değişmeden kullanıcı tarafından tekrar denenir. Çift tıklama/aynı anda tekrar engellenir. Yeni fiyat kabulünde yeni anahtar oluşturulur. Yeni sipariş açmadan önce belirsiz sonuç işletmeden doğrulanmalıdır.
- Cart API / public order tracking endpoint'i yok. Sepet, bekleyen istek ve makbuz sadece açık SPA belleğindedir; yenileme/kapatmada kaybolurlar. Belirsiz siparişte sayfadan ayrılma uyarısı verilir; bu uyarı tarayıcı tarafından atlanabilir. Sonuç bilinmiyorsa yeniden sipariş açmayın, işletmeyi arayın. Gerçek sunucu tarafı kalıcı sepet / güvenli sipariş sorgulama gerektiğinde backend endpoint'i eklenmelidir.
- Kampanya kapatma tercihi yalnızca açık sayfa belleğinde tutulur; yeniden yüklemede aktif popup tekrar gösterilebilir. Public duyuru ve kampanyalar API arızasında gizlenir, sahte içerik gösterilmez.
- Blog, hero, işletme iletişim bilgileri ve tasarım statik kaldı (müşterinin isteği ve mevcut public sözleşme). Contact endpoint'i olmadığı için organizasyon formu yalnızca kullanıcının e-posta uygulamasında taslak açar; başarıyla gönderilmiş gibi davranmaz.
- Teslimat bilgilendirmesi gerçek akışa uygun teknik açıklamadır; satış öncesi gerekli işletme/hukuki metinler yetkili tarafından hazırlanmalıdır.

## Yerel kontrol

```bash
npm run test:store
node scripts/test-auth.cjs
node scripts/test-catalog.cjs
node scripts/test-admin-api.cjs
npm run build
npm run dev
```

test:store ve diğer Node testleri mock HTTP kullanır, gerçek sunucuya sipariş yazmaz. npm run dev ise gerçekten gateway'e bağlanır; sipariş onaylamadan önce test ortamının hazır olduğundan emin olun.

## Gerçek domain öncesi kontrol listesi

- [ ] İşletme aktif ürün, varyant, kategori, fiyat, banka hesabı, teslimat bölgesi, saatleri ve kampanyaları kontrol etsin.
- [ ] Backend: hedef HTTPS origin için CORS; OPTIONS, GET/POST ve Idempotency-Key, Content-Type, Accept izinleri. Yönetim JWT header izinleri ayrıca korunmalı.
- [ ] Backend: idempotency kalıcı ve atomik mi? Aynı key + aynı body tekrar senaryosunda tek sipariş, değişik body reddi, eşzamanlı siparişler.
- [ ] Backend: fiyat değişimi, quote expiry, uygun olmayan slot, stok/aktiflik, banka hesabı değişimi, idempotent hata ve tekrar senaryoları.
- [ ] Admin: yetkisiz GET/POST/PUT/DELETE istekleri 401/403; frontend route guard tek güvenlik katmanı değildir.
- [ ] Müşteri: masaüstü, iOS Safari ve Android Chrome, adet/kart notu, pickup/adrese teslim, mobil mini sepet.
- [ ] İşletme: test siparişi gerçek panelde aynı numara/kalem/tutar/teslimat ile görülüyor; işletme onayı ve ödeme durumu işlemleri doğrulanıyor.
- [ ] Gerçek domain TLS, DNS ve SPA yayınlama; mevcut hash routing çalışmalı. GitHub Pages eski demosu güncellenmemişse şifresiz eski görünüm kalabilir; yayına hazır olmadan public deployment yapmayın.
- [ ] İşletmenin gerçek banka bilgileri ve sipariş süreci, iletişim adresleri, gerekli ön bilgilendirme / mesafeli satış / gizlilik metinleri yetkili tarafından doğrulansın.
- [ ] index.html noindex,nofollow test yayını için korunmuştur. Canlıya hazır olunca uygun SEO/robots ayarını ayrıca yapın.
