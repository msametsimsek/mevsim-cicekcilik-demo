# Mevsim – kalan yönetim modüllerinin API entegrasyonu

## Bağlantılar
Tüm yönetim işlemleri mevcut Orval generated client ve `authorized` üzerinden ilerler.
Yeni endpoint veya elle yazılmış fetch yoktur. Kullanıcı/ürün/kategori ve JWT mekanizması korunur.

| Alan | Operasyon |
| --- | --- |
| Siparişler | adminOrderGetList, adminOrderGetById, adminOrderChangeStatus |
| Ödemeler | adminPaymentGetList, adminPaymentConfirm, adminPaymentReject, adminPaymentRefund |
| Banka hesapları | adminBankAccountGetList, GetById, Add, Update, Delete |
| Teslimat bölgeleri | adminDeliveryZoneGetList, GetById, Add, Update, Delete |
| Saat aralıkları | adminDeliverySlotGetList, GetById, Add, Update, Delete |
| Genel teslimat ayarları | adminDeliverySettingGet, adminDeliverySettingUpdate |
| Duyurular | adminAnnouncementGetList, GetById, Add, Update, Delete |
| Kampanyalar | adminCampaignGetList, GetById, Add, Update, Delete |

34 operasyon bağlandı. Kampanya görseli için önceki `adminFileAdd` entegrasyonu tekrar kullanılır.

- Sipariş listesi sunucu tarafında sayfalama/arama/filtreleme yapar. Sipariş detayı gerçek ödeme, teslimat, ürün, gönderen/alıcı ve durum geçmişini gösterir.
- Sipariş durum butonları yalnızca API'nin `allowedNextStatuses` dizisinden üretilir. Ücretler ve tutarlar API'deki kuruş tamsayılarıdır.
- Ödemeler ayrı listelenir. Detay ödeme kaydının `orderId` alanıyla sipariş detayına açılır. Onay ve iade formunda gerçek banka işleminin kontrol edildiği açıkça işaretlenmeli. Tarih ve saat Türkiye saati, ISO 8601 +03:00 olarak gönderilir. Alınan tutar sipariş tutarından az olamaz; iade kalan alınan tutarı aşamaz. İade işlemi bankadan para transfer etmez, yapılmış iadenin kaydını tutar. Ödeme kuralları son olarak backend tarafından uygulanır.
- Banka, bölge, saat, duyuru ve kampanyalarda kayıt bazlı CRUD kullanılır. Düzenlemeden önce detay ucu çağrılır, eksik kritik bilgilerden güncelleme yapılmaz. Silme ayrı onay ister; çoklu yerel/toplu kaydetme artık yoktur.
- Banka ve genel teslimat ayarları mevcut yönetici rol kısıtlarını korur. Personel için bu rota ve menüler kapalıdır. Backend asıl yetki kontrolüdür.
- Kampanya yerleşimi `Banner` / `Popup`, zaman aralığı, sıra, URL, görsel ve aktiflik gerçek DTO alanlarıdır. Revizyon sunucu tarafından oluşturulur. Görsel seçimden sonra yalnızca Kaydet sırasında yüklenir; kullanılmayan dosyalar otomatik silinmez.
- Mutasyonlar otomatik tekrar edilmez. Belirsiz sunucu/ağ yanıtında kaydın güncel halini kontrol etmeden tekrar gönderme engellenir.
- Admin ekranlarından demo modülü banner'ı ve demo reset işlemi kaldırıldı. Mağaza/checkout/blog public ekranlarının servis entegrasyonu ayrı aşamadır; admin'de kaydedilen gerçek kayıtlar demo mağazaya henüz yansımaz. Kullanıcı, audit log, dosya kütüphanesi ve blog yönetim modülleri bu patch kapsamında değildir.

## Oturum ve GitHub Pages
Yönetim panelinin giriş kontrolü login + Auth/Detail başarısı gerektirir. Access/refresh token ve bitiş tarihi yalnızca yönetici sekmesinin sessionStorage alanında saklanır; her yenilemede Auth/Detail ile sunucu doğrulaması yapılır. Korunan route'lar ayrıca panel bileşeninde anonim kullanıcıyı reddeder.
- Yeni bağımsız tarayıcı/sekme giriş ekranına gider; mevcut sekmedeki tam sayfa yenileme doğrulanmış oturumu korur.
- Mağazaya dön bağlantısı yeni bir sayfa yüklemesi başlatır; yönetim belleği sıfırlanır, sunucu refresh token iptali mümkün olduğunda yapılır. Mağazadan geri dönüşte tekrar giriş istenir.
- Başarılı login sonrası admin sayfaları arasında gezinmek yeniden parola istemez. Parola hiçbir şekilde kaynak koda yazılmaz.
- GitHub Pages'in eski deploy'u yerel patch'ten etkilenmez. Güncel kaynakların GitHub'a commit/push edilmesi ve Pages deployment'ının başarıyla sonuçlanması gerekir. Yayınlanmış sayfada yeni özel tarayıcı penceresiyle `/#/admin` ve `/#/admin/siparisler/31` kontrol edin. Yerel ZIP, repository/Pages ayarlarını içermez; bu patch deploy yapmaz.
- Frontend route guard bir API güvenlik sınırı değildir; tüm gerçek admin endpointleri sunucuda JWT/rol doğrulaması yapmalıdır.

## Kontrol
```sh
node scripts/test-admin-api.cjs
node scripts/test-catalog.cjs
node scripts/test-auth.cjs
npm run test:store
npm run build
```
Testler mock HTTP yanıtlarıyla gerçek Orval istemcisini çalıştırır. Canlı işyeri kayıtlarına yazmaz. Production build üzerinde ayrı Chromium tarayıcı bağlamlarıyla giriş engeli, hatalı parola, yeni sekme, yenileme, mağazaya dönüş, ödeme ve sipariş işlemleri, banka/teslimat/içerik formları, personel rota kısıtı ve 390 px mobil taşma kontrolleri de mock API ile test edildi.
