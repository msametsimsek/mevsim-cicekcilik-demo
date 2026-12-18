import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const root='https://corumcicekcim.com';
const input=readFileSync('dist/sitemap.xml','utf8');
const urls=[...input.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
assert.ok(urls.length>=5);assert.equal(new Set(urls).size,urls.length);
for(const url of urls){
 const path=new URL(url).pathname;
 assert.ok(url.startsWith(root+'/')&&!url.includes('#'));
 const file='dist'+(path==='/'?'':path)+'/index.html';
 assert.ok(existsSync(file),file);
 const html=readFileSync(file,'utf8');
 assert.match(html,/<meta name="robots" content="index,follow/);
 assert.ok(html.includes('<link rel="canonical" href="'+url+'">'));
 assert.match(html,/<h1>/);
 assert.match(html,/<style id="mevsim-critical-css">/);
 assert.match(html,/<div id="seo-first-paint">/);
 assert.ok(html.indexOf('<style id="mevsim-critical-css">') < html.indexOf('<div id="seo-first-paint">'));
 assert.ok(html.includes('src="/assets/')&&html.includes('href="/assets/'));
 assert.equal((html.match(/<title>/g)||[]).length,1);
}
const home=readFileSync('dist/index.html','utf8');
assert.match(home,/<img src="\/images\/hero-960.webp"/);
assert.ok(home.includes('/blog/ozel-gunlerde-cicek-secimi'));
const schema=JSON.parse(home.match(/<script id="mevsim-schema" type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
assert.equal(schema['@type'],'Florist');assert.equal(schema.address.addressRegion,'Çorum');assert.equal(schema.name,'Mevsim Çiçekçilik');
for(const file of ['private.html','admin/index.html','admin/login/index.html','sepet/index.html','siparis-tamamlandi/index.html','404.html']){
 const html=readFileSync('dist/'+file,'utf8');
 if(file!=='404.html')assert.ok(!html.includes('id="seo-first-paint"'));
 assert.match(html,/<meta name="robots" content="noindex,nofollow">/);assert.ok(!html.includes('rel="canonical"'));
}
assert.match(readFileSync('dist/spa.html','utf8'),/content="index,follow/);
assert.match(readFileSync('dist/robots.txt','utf8'),/Sitemap: https:\/\/corumcicekcim.com\/sitemap.xml/);
console.log('PASS: '+urls.length+' canonical static pages, schema, sitemap, robots and private routes.');
