# Mevsim API sözleşmesi ve kod üretimi

Node 24 önerilir. Projede Orval 8.53.0 package.json ve package-lock.json ile sabittir.
`npm ci` ile lockfile kurulumu yapılır.

- `npm run api:sync`: gateway Swagger JSON'ını indirir, doğrular, üretir ve TypeScript ile kontrol eder.
- `npm run api:sync -- --from /path/swagger.json`: aynı işlemi indirilmiş gerçek Swagger JSON ile yapar.
- `npm run api:generate`: repodaki ham Swagger dosyasından tamamen çevrimdışı üretir.
- `npm run api:check`: geçici dizinde yeniden üretir, gateway sözleşmesi ve generated dosyalarını byte düzeyinde karşılaştırır. Dosyaları değiştirmez.
- `npm run api:verify`: sözleşme kontrolü, mevcut API/oturum/çerez testleri ve production build.

Kaynak: https://gateway.megriva.com/swagger/docs/v1/MevsimCicekcilikService

```
docs/openapi/mevsim.swagger.json     # Ham backend sözleşmesi
docs/openapi/mevsim.gateway.json     # Otomatik türetilen gateway sözleşmesi
orval.mevsim.config.mjs              # Orval tags-split, Fetch, gateway
scripts/orval-sync.mjs               # Sözleşme senkronizasyonu / üretim / drift kontrolü
src/api/generated/
  endpoints/                       # Swagger tag'larına göre Orval çıktısı
  models/                          # Orval DTO'ları
  mevsim.ts                        # Otomatik uyumluluk giriş noktası
src/api/storeApi.ts                 # Mağaza iş kuralları ve API adaptörü
src/api/response.ts                 # HTTP response çözümleme
src/admin/catalogApi.ts             # Admin katalog adaptörü
src/admin/operationsApi.ts          # Admin operasyon adaptörü
src/auth/session.ts                 # Oturum, JWT ve refresh davranışı
```

Ham Swagger sözleşmesi zaten /mevsim/ yollarını içerir. Yollar, DTO'lar, tag'lar ve operationId'ler elle değiştirilmez. Türetilen sözleşmede sadece gateway server adresi atanır. Yeni sözleşmede farklı path, birden fazla tag veya yinelenen/eksik operationId bulunursa otomatik işlem durur; backend ile sözleşme değişikliği görüşülmelidir.

Generated dizinine el ile kod veya iş mantığı eklenmez. Her üretim boş geçici dizinde yapılır; artık kullanılmayan generated dosyaları yeni çıktıdan kalkar. Mevcut importları korumak için giriş noktası otomatik üretilir; yeni kod isterse doğrudan ilgili tag modülünden import edebilir. Node ile TypeScript dosyalarını doğrudan çalıştıran bağımsız yardımcılar ESM çözümleyici veya derleme gerektirebilir; mevcut npm testleri kontrol edilmiştir.

TypeScript uyumsuzluğu olursa yeni generated ve sözleşme dosyaları geri alınır.
Bu kontrol tüm davranış değişikliklerini garanti etmez: başarılı sync sonrasında diff, api:verify ve gerekli canlı smoke testleri yapılmalıdır.
CI'da npm ci, npm run api:verify çalıştırılması önerilir. Build sırasında Swagger sunucusuna bağlanılmaz. Sözleşme ve generated dosyaları birlikte commit edilir.
Mevcut token yönetimi, public/admin erişim ve HTTP hata politikası generated dışındadır. Swagger indirme için kullanıcı adı, parola veya token gerekmez.
