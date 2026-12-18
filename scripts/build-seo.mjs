import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { articles } from '../src/blog/articles.ts';
import { site } from '../src/site.ts';
import { origin, publicPages, articleMeta, defaultImage, localBusiness } from '../src/seo/metadata.ts';
const dist='dist', template=readFileSync(join(dist,'index.html'),'utf8');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link=(path,label)=>'<a href="'+esc(path)+'">'+esc(label)+'</a>';
const nav='<nav aria-label="Ana menü">'+[['/','Ana sayfa'],['/cicekler','Çiçekler'],['/blog','Çiçek rehberi'],['/iletisim','İletişim'],['/bilgilendirme','Teslimat ve bilgilendirme']].map(([p,l])=>link(p,l)).join(' · ')+'</nav>';
const footer='<footer><p>'+esc(site.name)+' · '+esc(site.address)+' · '+link('tel:'+site.phone.replace(/\s/g,''),site.phone)+'</p></footer>';
const articleLinks=articles.map(a=>'<li>'+link('/blog/'+a.slug,a.title)+'<p>'+esc(a.summary)+'</p></li>').join('');
const intro={
 '/':'<h1>Her mevsim, her duyguya bir çiçek.</h1><p>Çorum’da çiçek siparişi için buketler, aranjmanlar ve özel gün çiçeklerini keşfedin. Mevsim Çiçekçilik 1997’den beri Çorum’da.</p><p>'+link('/cicekler','Çiçek koleksiyonunu keşfet')+'</p><h2>Mevsim Çiçek Rehberi</h2><ul>'+articleLinks+'</ul>',
 '/cicekler':'<h1>Çiçekler</h1><p>Çorum’da çiçek siparişi için buketleri, saksı çiçeklerini ve aranjmanları keşfet. Renk, bütçe ve kategoriye göre filtrele.</p><p>Ürünler ve fiyatlar güncel katalog yüklendiğinde gösterilir.</p>',
 '/blog':'<h1>Çiçek rehberi</h1><p>Özel günler, çiçeklerin anlamları, hediye fikirleri ve bakım önerileri.</p><ul>'+articleLinks+'</ul>',
 '/iletisim':'<h1>Organizasyon &amp; iletişim</h1><h2>'+esc(site.name)+'</h2><p>'+esc(site.address)+'</p><p>'+link('tel:'+site.phone.replace(/\s/g,''),site.phone)+'</p><p>'+link(site.maps,'Google Haritalar')+'</p>',
 '/bilgilendirme':'<h1>Teslimat ve bilgilendirme</h1><p>Teslimat bölgesi, uygun tarih ve saatler sipariş sırasında gösterilir. Kesin ürün fiyatı ve teslimat ücreti sipariş özetinde sunucudan hesaplanır.</p><p>Sipariş oluşturulduktan sonra havale / EFT bilgileri ve sipariş numarası gösterilir.</p>',
};
function head(m, schema) {
 const image=m.image??defaultImage;
 const tags=[ '<title>'+esc(m.title)+'</title>', '<meta name="description" content="'+esc(m.description)+'">', '<meta name="robots" content="'+(m.index?'index,follow,max-image-preview:large':'noindex,nofollow')+'">' ];
 if(m.path&&m.index) tags.push('<link rel="canonical" href="'+esc(origin+m.path)+'">');
 for(const [k,v] of Object.entries({'og:title':m.title,'og:description':m.description,'og:type':m.type??'website','og:url':m.path?origin+m.path:origin,'og:image':image,'og:locale':'tr_TR','og:site_name':site.name}))tags.push('<meta property="'+k+'" content="'+esc(v)+'">');
 for(const [k,v] of Object.entries({'twitter:card':'summary_large_image','twitter:title':m.title,'twitter:description':m.description,'twitter:image':image}))tags.push('<meta name="'+k+'" content="'+esc(v)+'">');
 if(schema)tags.push('<script id="mevsim-schema" type="application/ld+json">'+JSON.stringify(schema).replace(/</g,'\\u003c')+'</script>');
 return tags.join('\n');
}
function render(meta, content='',schema) {
 if(!template.includes('<!-- MEVSIM SEO START -->')||!template.includes('<div id="root"></div>'))throw Error('SEO HTML şablonu eşleşmiyor.');
 return template.replace(/<!-- MEVSIM SEO START -->[\s\S]*?<!-- MEVSIM SEO END -->/,head(meta,schema))
 .replace('<div id="root"></div>', '<div id="root">'+(content?'<div class="wrap page-intro">'+nav+'<main>'+content+'</main>'+footer+'</div>':'')+'</div>');
}
const urls=[];
for(const [path,m] of Object.entries(publicPages)){
 const dir=join(dist,path.replace(/^\//,''));mkdirSync(dir,{recursive:true});
 writeFileSync(join(dir,'index.html'),render(m,intro[path],path==='/'||path==='/iletisim'?localBusiness(site):undefined));urls.push(origin+path);
}
for(const a of articles){
 const path='/blog/'+a.slug; if(!/^[a-z0-9-]+$/.test(a.slug))throw Error('Geçersiz blog slug');
 const dir=join(dist,'blog',a.slug);mkdirSync(dir,{recursive:true});
 const content='<article><h1>'+esc(a.title)+'</h1><p>'+esc(a.summary)+'</p><img src="/images/'+esc(a.image)+'" alt="'+esc(a.imageAlt)+'" width="960" height="640">'+a.sections.map(s=>'<h2>'+esc(s.heading)+'</h2><p>'+esc(s.text)+'</p>').join('')+'<p>'+esc(a.tip)+'</p></article>';
 writeFileSync(join(dir,'index.html'),render(articleMeta(a),content));urls.push(origin+path);
}
writeFileSync(join(dist,'spa.html'),render({title:'Mevsim Çiçekçilik',description:'Çorum çiçek koleksiyonu.',index:true}));
writeFileSync(join(dist,'private.html'),render({title:'Mevsim Çiçekçilik',description:'Mevsim Çiçekçilik',index:false}));
for(const path of ['sepet','siparis-tamamlandi','kvkk','cerez-politikasi','admin','admin/login']) {
 const dir=join(dist,path);mkdirSync(dir,{recursive:true});writeFileSync(join(dir,'index.html'),render({title:'Mevsim Çiçekçilik',description:'Mevsim Çiçekçilik',index:false}));
}
writeFileSync(join(dist,'404.html'),render({title:'Sayfa bulunamadı | Mevsim Çiçekçilik',description:'Sayfa bulunamadı.',index:false},'<h1>Sayfa bulunamadı</h1><p>'+link('/','Ana sayfaya dön')+'</p>'));
writeFileSync(join(dist,'robots.txt'),'User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml\n');
writeFileSync(join(dist,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(u=>'<url><loc>'+esc(u)+'</loc></url>').join('\n')+'\n</urlset>\n');
console.log('SEO: '+urls.length+' static public pages, sitemap, robots and route shells generated.');
