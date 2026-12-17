# Mevsim yönetim paneli – katalog entegrasyonu

## Kapsam
Ürün ve kategori ekranları artık tarayıcı demo deposunu kullanmaz. Çağrılar yalnızca mevcut Orval istemcisi ve `authorized` üzerinden yapılır. Yeni veya elle yazılmış HTTP endpointi yoktur.

| Modül | Gerçek Orval operasyonları |
| --- | --- |
| Ürün | adminProductGetList, adminProductGetById, adminProductAdd, adminProductUpdate, adminProductDelete |
| Kategori | adminCategoryGetList, adminCategoryGetById, adminCategoryAdd, adminCategoryUpdate, adminCategoryDelete |
| Görsel | adminFileAdd (multipart, File) |

- Ürün listesinde 0 tabanlı sayfalama (20 kayıt), sunucu taraflı arama, aktiflik ve kategori filtresi bulunur. Kategori sayısı backend'in `productCount` değeridir.
- Detaydan gelen gerçek varyant ID'leri, kategori ID'leri, slug ve sıralama korunur. Var olan varyantın ID'si gönderilir, yeni varyant ID'siz gönderilir. Çıkarılan varyant sunucudaki listeden silinir. Bunun için ayrı onay bulunur. Eksik detaydan güncelleme yapılmaz.
- TL girişleri kuruş tamsayısına dönüştürülür. Türkçe virgül veya nokta kullanılabilir.
- Kayıt seçilen görseli önce yükler, API'nin döndürdüğü URL'yi `imageUrl` olarak gönderir. JPG/PNG/WebP/GIF, 5 MB sınırı. Multipart boundary'yi tarayıcı oluşturur. Kullanıcı kaydetmeden dosya sunucuya yüklenmez. Yükleme başarılı ancak kayıt reddedilirse URL formda korunur; başarılı yüklemeler otomatik silinmez. Kullanılmayan yüklemeler arka uçta kalabilir; dosya listeleme/silme yönetimi bu aşamaya dahil değildir.
- Yazma isteği otomatik tekrarlanmaz. Belirsiz mutasyon sonucu (ağ kaybı, timeout, 5xx, doğrulanamayan başarı gövdesi) formda yeniden gönderimi kilitler; liste/detay kontrol edilmelidir. Silme ve kayıt işlemlerinde tek eşzamanlı istek ve sunucu onayı beklenir.
- Gerçek mağaza, checkout, sipariş, ödeme, banka ve teslimat modülleri henüz bağlanmadığından canlı katalog yönetimi mağaza demosunu değiştirmez. Demo kayıtlar sunucuya taşınmaz.

## Kontrol (Node 24)
```sh
node scripts/test-catalog.cjs
node scripts/test-auth.cjs
npm run test:store
npm run build
```
Katalog sözleşme testi gerçek Orval kodunu, sahte HTTP yanıtlarıyla çağırır; üretim sunucusuna mutasyon atmaz.

Canlı kabul testi için yalnızca işletmenin onayladığı test kayıtlarıyla:
1. Yetkili hesapla giriş yapın ve kategoriler listesinin yüklenmesini kontrol edin.
2. Test kategorisi oluşturun, düzenleyin, ürün sayısına bakın.
3. Test ürünü ekleyin, varyantları ve fiyatlarını belirleyin; görsel yükleyin.
4. Ürün detayına yeniden girin; varyant ID'lerinin korunduğunu, görsel URL'si ve fiyatların doğru olduğunu kontrol edin.
5. Aktif/pasif ve kategori filtrelerini, sayfa ilerleme/geri dönüşünü doğrulayın.
6. Test kaydını silin. Aktif ürün barındıran kategoriyi silmeye çalışmak iş kuralı hatası döndürür; test ürünleri kaldırıldıktan sonra yalnızca test kategorisini silin.
