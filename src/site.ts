export type PageKey = 'home' | 'shop' | 'cart' | 'contact' | 'legal' | 'product';
export const site = {
  name: 'Mevsim Çiçekçilik', shortName: 'MEVSİM', subtitle: 'ÇİÇEKÇİLİK',
  founded: 1997, tagline: 'Çorum’da her duyguya eşlik eden çiçekler.',
  demo: true,
  // Public business information; verify current contact and delivery terms before launch.
  whatsapp: '',
  instagram: 'https://www.instagram.com/mevsimcicekcorum/',
  maps: 'https://share.google/BD2p1cA8KEE9PaZw3',
  email: 'mesut_kaplan_@hotmail.com',
  phone: '0364 224 93 39', mobile: '0534 775 30 78', secondaryMobile: '0535 225 51 46',
  address: 'Yavruturna Mahallesi, Bahabey Caddesi No:38, 19100 Çorum Merkez/Çorum',
  mapEmbed: 'https://maps.google.com/maps?q='+encodeURIComponent('Mevsim Çiçekçilik, Yavruturna, Bahabey Caddesi No:38, Çorum, Türkiye')+'&output=embed',
  features: { cart: true, delivery: true },
};
export const asset = (path: string) => path.startsWith('data:image/') ? path : `${import.meta.env.BASE_URL}${path.replace(/^\//,'')}`;
export const whatsappUrl = (message:string) => /^\d{10,15}$/.test(site.whatsapp) ? `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(message)}` : '';
