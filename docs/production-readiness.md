# Mevsim Çiçekçilik — Production readiness denetimi
**Tarih:** 17 Aralık 2026  
**Hedef:** https://www.corumcicekcim.com/  
**Kapsam:** Önceki mağaza API entegrasyonu üzerine yönetici oturum hotfix'i ve KVKK/çerez güncellemesi. React, Vite, TypeScript ve Orval. Blog içerikleri statik ve değişmeden korunmuştur.

## 1. Sonuç ve sınırlar

Ön yüzün derleme ve yerel regresyon kontrolleri başarılı. Gerçek alan adına erişim bu denetimde HTTP/2 bağlantı hatasıyla sonuçlandığı için canlı admin beyaz ekranının kesin nedeni, canlı API yanıtları, sunucu başlıkları ve hosting dağıtım ayarları doğrulanamadı. Backend kaynak kodu ve sunucu yapılandırmasına erişim yok. Gerçek sipariş veya yönetim verisi değiştirilmedi. Tarayıcı testlerinde mevcut Swagger DTO'larına uygun, ağ seviyesinde taklit edilmiş yanıtlar kullanıldı; bunlar canlı uçtan uca test değildir.

| Öncelik | Bulgu | Durum |
|---|---|---|
| P0 | Refresh sırasında oturum kaybı | Ön yüzde düzeltildi; aynı sekmede sessionStorage, sunucu doğrulaması, gerektiğinde token yenileme. Yerel production build testi geçti. |
| P0 | Login sonrası beyaz ekran | Oturum yükleme sırası, dashboard yanıt kontrolleri ve hata sınırı iyileştirildi. Canlı asıl neden henüz doğrulanmadı. |
| P0 | Yetkisiz admin erişimi | Temiz tarayıcıda login, rol kontrolü, logout ve terminal 401 regresyonları geçti. Backend yetkilendirmesi ayrıca doğrulanmalı. |
| P0 | KVKK veri sorumlusu, başvuru kanalı ve gerçek veri işleme envanteri eksik | Metin taslak; işletme onayı ve doğrulanmış bilgiler şart. |
| P0 | Canlı domain API entegrasyonu, CORS, ödeme ve sipariş | Canlı kabul testi bekliyor. |
| P1 | İsteğe bağlı harita ve çerez tercihleri | İlk yüklemede kapalı, onay ve geri çekme mekanizması mevcut. Canlı iframe ayrıca hukuki/teknik onay olmadan kapalı. |
| P1 | Harici medya kaynakları | Bilinen HTTPS kaynaklarıyla sınırlandırıldı; diğer resim URL'leri placeholder gösterir. Mevcut canlı görseller kontrol edilmeli. |
| P1 | Güvenlik başlıkları ve önbellek | Nginx örneği eklendi; canlı sunucuda uygulanmadı. |
| P1 | SEO | Mevcut index.html noindex,nofollow korunuyor. Kamuya açık indeksleme onayından sonra kaldırılmalı; hash router için ileride temiz URL ve sunucu rewrite değerlendirilmeli. |
| P2 | Performans | Build boyutları ölçüldü. Canlı Lighthouse/LCP ölçülmedi. |

## 2. Yönetici oturumu

- Oturumun sayfadan ayrılma/yükleme sırasında yanlışlıkla iptal edilmesi giderildi. Aynı sekmede refresh sonrasında sunucudan yetki doğrulanmadan panel açılmaz; gerekiyorsa token yenilenir.
- Şifre ve kullanıcı profili depolanmaz; access/refresh token ve son kullanma bilgisi sekme kapsamlı sessionStorage kullanır. Bu, XSS karşısında HttpOnly çerez kadar güvenli değildir; uzun vadede backend'in güvenli HttpOnly/Secure refresh çerezi sunması tercih edilir. Yeni bağımsız sekme/tarayıcı giriş ister. Tarayıcının sekme kopyalama veya opener davranışı sessionStorage'ı başlangıçta klonlayabilir. Açık çıkış ve mağazaya dönme oturumu temizler; sunucu iptali best-effort yapılır. Süre dolarsa ve yenileme başarısızsa giriş gerekir.
- Başlangıçta yükleme durumu; bozuk dashboard yanıtlarında güvenli varsayımlar; render/lazy-chunk hatalarında tekrar deneme/yenileme arayüzü. Hata gövdesindeki dahili 5xx detayları kullanıcıya sızdırılmaz.
- API istekleri yönlendirme ve istemeden domainler arası kimlik bilgisi gönderimine karşı sınırlandırıldı. Son 401'de oturum kapanır.
- Önceki paylaşımlarda görünmüş başlangıç yönetici şifresi değiştirilmelidir; aktif refresh tokenlar backend'den iptal edilmelidir. Şifreyi kaynak, log veya .env VITE_ değişkenine koymayın.

## 3. Mağaza ve sipariş bütünlüğü

Ürün/kategori, duyuru, kampanya, banka, bölge, teslimat ayarları, saat aralığı ve sipariş tutarları gerçek Orval servis sözleşmesine bağlıdır; yerel demo verisine dönüş yoktur. Alışveriş sepeti ve kişisel sipariş alanları sayfa belleğinde tutulur, refresh sonrası kaybolur. Checkout fiyat teklifi sunucudan alır, sunucu fiyat değişimini tekrar onaylatır, sipariş numarası ve IBAN oluşturulan sipariş yanıtından gelir. Ağ sonucu belirsizken aynı Idempotency-Key ve aynı istekle yeniden doğrulama kullanılır. Yeni bir sayfa yüklemesi sonrası belirsiz siparişin bulunması için backend'de güvenli sipariş sorgulama/iyileştirme yeteneği ayrıca değerlendirilmeli.

Backend kabul kontrolleri: fiyat ve teslimat tutarı sunucuda hesaplanmalı; ürün/varyant/slot/banka aktifliği ve stok/kapasite doğrulanmalı; idempotency anahtarı eşzamanlı tekrarlarda tek sipariş üretmeli; banka snapshot değişmemeli; yetkisiz sipariş verisi erişimi engellenmeli. Yönetici rolü ve her mutasyon sunucuda kontrol edilmeli. Login ve sipariş endpoint'leri için hız sınırlaması, PII içermeyen hata/log, yedek/geri yükleme ve saklama-imha politikası doğrulanmalı.

## 4. KVKK ve çerezler

- KVKK ve çerez politikası sayfaları, footer bağlantıları ve veri girilen alanlarda aydınlatma bağlantıları eklendi. Siparişin tamamlanması gereksiz açık rızaya bağlanmadı.
- Tercih kaydı yalnız sürüm, harici harita seçimi ve karar tarihini içerir; 180 günlük geçerlilik uygulama tasarım kararıdır, kanuni süre olarak sunulmaz. Tercih her zaman değiştirilebilir. Analiz/reklam etiketi bu ön yüz kodunda yok. Hosting/API tarafından ayarlanan gerçek çerezler canlı tarayıcıda ayrıca envanterlenmeli.
- İsteğe bağlı harita onay yoksa iframe isteği oluşturmaz. Geri alma iframe'i kaldırır; üçüncü tarafın kendi alan adındaki geçmiş çerezi silmez. Canlı build'de widget varsayılan olarak devre dışıdır. Haritaya dış bağlantı çalışır.
- `docs/deploy/privacy-env.example` içindeki değişkenleri doğrulanmış kamuya açık değerlerle .env.production'a ekleyin. Resmi unvan, uygun başvuru kanalı, veri işleme amaçları, hukuki sebepler, aktarım alıcıları, gerçek saklama süreleri ve süreçleri işletme ile teyit edip metni revize edin. Yalnız bundan sonra VITE_KVKK_NOTICE_APPROVED=true yapılmalı. Google Haritalar sağlayıcısı, çerez envanteri ve yurt dışı aktarım şartları ayrıca teyit edilirse VITE_MAP_EMBED_APPROVED=true yapılabilir. Açık rıza seçeneği tek başına her aktarım için yasal güvence değildir.
- Mesafeli satış kapsamı, ön bilgilendirme, tüketici hakları ve siparişe ilişkin diğer ticari/yasal metinler bu frontend denetiminin dışında; işletme tarafından ayrıca incelenmelidir. Bu rapor hukuki uygunluk belgesi değildir.

Kaynaklar (resmi KVKK):
- https://www.kvkk.gov.tr/Icerik/2033/Aydinlatma-Yukumlulugu-
- https://www.kvkk.gov.tr/Icerik/4132/aydinlatma-yukumlulugunun-yerine-getirilmesinde-uyulacak-usul-ve-esaslar-hakkinda-teblig
- https://www.kvkk.gov.tr/Icerik/7765/2023-1645
- https://www.kvkk.gov.tr/Icerik/2053/Yurtdisina-Aktarim

## 5. Hosting / güvenlik / dağıtım

- HTTPS sertifikası, www ve kök domain yönlendirmesi, tek kanonik adres; gateway CORS izinleri gerçek origin'lerle (www ve kullanılıyorsa apex) doğrulanmalı. Tarayıcı preflight için Authorization, Content-Type ve Idempotency-Key izinleri kontrol edilmeli. Origin izinleri gereğinden geniş olmamalı.
- `docs/deploy/security-headers.conf.example` sunucu tipine göre uyarlanacak Nginx örneğidir. Staging'de denemeden canlı host'a kopyalamayın. CSP önce report-only, sonra test edilen kaynak listesiyle enforce; HTTPS kontrolü sonrası HSTS; nosniff, frame-ancestors, Referrer-Policy, Permissions-Policy.
- Yönetim/sipariş hassas API yanıtları no-store; index.html revalidate/no-cache; hash'li JS/CSS uzun süreli immutable. Eksik JS dosyası için HTML döndürülmemeli, doğru MIME/404 kullanılmalı.
- Deploy: npm run build; dist içeriğinin tamamını hedef web köküne aktarın. Yeni hash'li assets önce, index.html en son. Geçişte eski hash'li dosyaları hemen silmeyin. Sunucu/CDN index önbelleğini temizleyin.
- Medya izin verilen adresler: statik.megriva.com, gateway.megriva.com, corumcicekcim.com, www.corumcicekcim.com ve sitenin kendi güvenli origin'i. İşletmenin gerçek ürün/kampanya görselleri başka host kullanıyorsa güvenilir yükleme kaynağına taşıyın ya da doğrulayıp ilgili allowlist/CSP'yi güncelleyin.
- Güvenlik başlıkları referansı: https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html ; REST güvenliği: https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html

## 6. Çalıştırılan kontroller

- TypeScript + Vite production build: başarılı (1645 modül).
- npm audit: denetim anında 0 bildirilen açık; bu güvenlik garantisi değildir.
- test-auth: token geçerliliği, restore, 401 ve depolama doğrulaması.
- test-catalog: ürün/kategori ve görsel.
- test-admin-api: sipariş, ödeme, banka, teslimat, duyuru/kampanya, ayarlar ve yetki; 25 CRUD akışı.
- test:store: gerçek DTO eşleşmeleri, teklif/idempotency, URL güvenliği.
- test:privacy: tercih saklama, süre ve sürüm doğrulama.
- Tarayıcı, yerel production build: yeni tarayıcı/sekme giriş ister, yanlış şifre, aynı sekmede refresh, mağazaya dönüş sonrası yeniden login, yönetim ödeme/sipariş/banka/teslimat/kampanya, rol ayrımı, yakalanmamış JS hatası yok.
- Tarayıcı, yerel geliştirme (harita ağ isteği taklitli): mobil tercih paneli, reddetme, refresh sonrası tercih, izin verme ve geri çekme, politika sayfaları, Escape, yatay taşma olmaması.
- Tarayıcı, son production build: sunucu ürün/kategori/kampanya, mobil sepet, teklif fiyat değişimi, 503 + aynı anahtarla yeniden deneme, makbuz, mağazadan teslim, yalnız çerez tercihi depolama, hata sonrası tekrar deneme, statik blog, yatay taşma olmaması; geçti. Varsayılan canlı ayarda yalnızca gerekli tercihi kullanıldı.
- Patch preflight: uyuşmayan kaynakta hiçbir dosyayı değiştirmeden durdu. Temiz kaynakta kurulum ve dosya bazında geri alma doğrulandı.
- Build: ana JS 397,67 kB / gzip 117,63 kB; CSS 60,24 / gzip 12,97 kB; admin chunk 82,35 / 20,83 kB; auth chunk 6,91 / 2,63 kB.

## 7. Canlı kabul listesi

- [ ] Yönetici hotfix'i; ardından KVKK/çerez patch'i uygun kaynak sürümüne uygulanıp build alınır.
- [ ] Canlı .env ve resmi metinler doğrulanır; harita değerlendirmesi tamamlanmadan kapalı tutulur.
- [ ] Gizli pencere admin adresinde login ister. Doğru giriş paneli açar; yanlış giriş doğru hata mesajı.
- [ ] Ctrl/Cmd+R sonrası aynı sekmede oturum kalır; dashboard ve admin alt sayfaları açılır.
- [ ] Çıkış sonrası ve yeni bağımsız tarayıcıda login istenir; yetkisiz rol backend'de engellenir.
- [ ] Network'te JS/CSS 200, doğru MIME; Auth/Detail ve dashboard istekleri başarılı. Başarısızsa HTTP kodu ve kişisel veri/token içermeyen hata mesajı alınır.
- [ ] Mobil ürün ve mini sepet, stok/teslimat, tutar teklifi, test siparişi, sipariş numarası/IBAN, admin sipariş ve ödeme doğrulaması kontrollü olarak test edilir. Gerçek para gönderilmez.
- [ ] Çerez tercihi, ret, yeniden tercih, ilk yüklemede harici istek yok; storage ve gerçek API/host çerezleri kontrol edilir.
- [ ] Ürün/kampanya görselleri, blog, iletişim ve harita dış bağlantısı bozulmadan çalışır.
- [ ] KVKK onayı, ticari metinler, HTTPS/CORS ve güvenlik başlıkları tamamlanır. Sonrasında SEO indeksleme ve canlı performans testi.

