export const origin = 'https://corumcicekcim.com';
export const brand = 'Mevsim Çiçekçilik';
export type Meta = { title: string; description: string; path?: string; image?: string; index: boolean; type?: string };
type BlogEntry = { slug: string; title: string; summary: string; image: string };
export const publicPages: Record<string, Meta> = {
  '/': { title: 'Çorum Çiçekçi | Çorum Çiçek Siparişi – Mevsim Çiçekçilik', description: '1997’den beri Çorum’da Mevsim Çiçekçilik. Buketler, güller, orkideler ve özel gün çiçekleri; çiçek siparişi ve teslimat seçeneklerini keşfedin.', path: '/', index: true },
  '/cicekler': { title: 'Çorum Çiçek Siparişi ve Buketler | Mevsim Çiçekçilik', description: 'Çorum’da çiçek gönderin. Buket, gül, orkide, saksı çiçeği ve aranjman seçeneklerini inceleyin; fiyat ve teslimat bilgilerini siparişte görün.', path: '/cicekler', index: true },
  '/blog': { title: 'Çiçek Rehberi: Bakım, Anlamlar ve Özel Günler | Mevsim Çiçekçilik', description: 'Çiçeklerin anlamları, özel günlerde buket seçimi ve çiçek bakımına dair Mevsim Çiçekçilik rehberi.', path: '/blog', index: true },
  '/iletisim': { title: 'Çorum Mevsim Çiçekçilik İletişim ve Adres', description: 'Çorum Merkez, Bahabey Caddesi üzerindeki Mevsim Çiçekçilik mağazasının adresi, telefonları ve organizasyon talepleri.', path: '/iletisim', index: true },
  '/bilgilendirme': { title: 'Çorum Çiçek Teslimatı ve Sipariş Bilgileri | Mevsim Çiçekçilik', description: 'Çiçek siparişinde teslimat bölgeleri, tarihler, ödeme ve sipariş süreci hakkında bilgi alın.', path: '/bilgilendirme', index: true },
};
export function articleMeta(a: BlogEntry): Meta {
  return { title: a.title + ' | ' + brand, description: a.summary, path: '/blog/' + a.slug, image: origin + '/images/' + a.image, index: true, type: 'article' };
}
export function pageMeta(path: string, entries: BlogEntry[]): Meta {
  const key = path.replace(/\/+$/, '') || '/';
  if (Object.prototype.hasOwnProperty.call(publicPages, key)) return publicPages[key];
  const a = entries.find(x => '/blog/' + x.slug === key);
  if (a) return articleMeta(a);
  if (/^\/cicekler\/[^/]+$/.test(key)) return { title: 'Çiçek Koleksiyonu | ' + brand, description: 'Çiçek detaylarını ve sipariş seçeneklerini keşfedin.', index: true };
  return { title: brand, description: 'Mevsim Çiçekçilik', index: false };
}
export const defaultImage = origin + '/images/hero-960.webp';
export function localBusiness(info: {name:string;phone:string;address:string;instagram:string;maps:string;founded:number}) {
  return {'@context':'https://schema.org','@type':'Florist','@id':origin+'/#florist',name:info.name,url:origin+'/',telephone:'+90'+info.phone.replace(/\D/g,'').replace(/^0/,''),address:{'@type':'PostalAddress',streetAddress:info.address.split(', 19100')[0],addressLocality:'Çorum Merkez',addressRegion:'Çorum',postalCode:'19100',addressCountry:'TR'},sameAs:[info.instagram,info.maps],foundingDate:String(info.founded)};
}
