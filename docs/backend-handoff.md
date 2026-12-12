# Backend ekibine aktarım — Mevsim Çiçekçilik frontend v2

Bu belge API sözleşmesi değil, frontend ihtiyaç listesidir. Endpoint, DTO, servis adı veya authentication yöntemi belirlenmemiştir. Backend geliştiricisi OpenAPI sözleşmesini paylaştığında gerçek entegrasyon yapılacaktır. Mevcut `src/demo` yalnızca prototip verileri içindir.

| Alan | Frontend ihtiyaçları |
|---|---|
| Katalog | Ürün liste/detay, kategori liste, ürün boyutu ve fiyat seçenekleri, görsel, renk, aktif/öne çıkan durum |
| Yönetici | Güvenli giriş/çıkış, oturum yenileme veya doğrulama; yetki kontrolü |
| Yönetim | Ürün/kategori listeleme, oluşturma, düzenleme, silme/pasife alma; görsel yükleme |
| Teslimat | Bölge, ücret, ücretsiz teslimat kuralı, tarih/saat müsaitliği |
| Sipariş | Sepet kalemleri (ürün/variant ID, adet, kart notu), gönderici/alıcı, teslimat, fiyat özeti, benzersiz sipariş numarası |
| Ödeme | Havale banka adı, hesap sahibi, IBAN, ödenecek kesin tutar, açıklama ve manuel onay/red/iade kaydı |
| Operasyon | Sipariş liste/detay/filtreleme, durum değişiklikleri, dashboard metrikleri |

## Üretim koşulları
- Fiyat ve teslimat ücretleri sunucuda doğrulanmalı, para birimi ve kuruş/TL temsili sözleşmede kesinleştirilmeli. Frontend prototipi kuruş kullanır.
- Sipariş numarası ve idempotency sunucuda üretilmeli/doğrulanmalı; benzersiz indeks ve transaction ile tekrar siparişi engelleyin.
- Sipariş kalemleri, fiyatlar ve teslimat verileri sipariş anında snapshot olarak saklanmalı. Geçmiş kayıtlar ürün silme işleminden etkilenmemeli.
- Ödeme durumu ile sipariş durumu ayrı olmalı; ödeme onaylanmadan hazırlık aşamasına geçilmemeli. İptal ve iade geçişleri işletmeyle doğrulanmalı.
- Banka bilgilerini gerçek servisten alın; IBAN değişiklikleri ve manuel ödeme onayları yetkilendirilip denetim kaydına yazılmalı. Sipariş ekranında gerçek IBAN sunucudan sağlanmalı.
- Yönetim paneli ve müşteri bilgileri sunucu taraflı yetkilendirme ile korunmalı. Sipariş numarasını bilen herkes kişisel sipariş bilgilerini görememeli. Güvenli sipariş sorgulama istenirse ayrıca tasarlanmalı.
- Demo localStorage deposu kaldırılmalı; gerçek kişisel bilgiler burada tutulmamalı. Sepet saklama, oturum, hata yönetimi ve cache stratejisi sözleşmeye göre düzenlenmeli.
- Hukuki metinler, kişisel veri işleme, teslimat koşulları ve gerçek banka bilgileri işletme tarafından onaylanmadan canlıya çıkılmamalı.

## Entegrasyon sırası
OpenAPI sözleşmesi → tip/client üretimi (uygunsa Orval) → gerçek servis bağlantıları → frontend demo deposunun kaldırılması → auth/izinler → gerçek sipariş ve ödeme akışı uçtan uca testleri. API geldiğinde mevcut tipleri gerçek DTO'larla karşılaştırın; doğrudan eşleştiğini varsaymayın.

## v2.1 ek frontend ihtiyaçları
- Çoklu banka hesabı: benzersiz hesap kimliği, banka adı, hesap sahibi, IBAN, aktiflik ve sıralama. Sipariş onayında seçilen hesabın aktifliği sunucuda doğrulanmalı; ödeme talimatı sipariş anındaki banka bilgilerini saklamalı. Aktif banka yoksa sipariş oluşturulamaz. IBAN ve hesap yönetimi yetki/denetim kaydı gerektirir.
- Üst duyuru: kimlik, metin, aktiflik, sıralama.
- Kampanya: kimlik, başlık, açıklama, gösterim yeri (banner/popup), aktiflik, sıralama, izinli buton hedefi/metni, içerik sürümü. Kampanya gösterimi ile gerçek fiyat indirimi ayrı işlevlerdir.
- Bunlar frontend ihtiyaçlarıdır, API endpoint veya DTO sözleşmesi değildir.
