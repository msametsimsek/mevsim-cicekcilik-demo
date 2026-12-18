import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { articles } from '../blog/articles';
import { site } from '../site';
import { defaultImage, localBusiness, origin, pageMeta, type Meta } from './metadata';

function meta(selector: string, attribute: 'name'|'property', key: string, content: string) {
  const node = document.head.querySelector<HTMLMetaElement>(selector) ?? document.createElement('meta');
  node.setAttribute(attribute,key); node.content=content;
  if (!node.parentNode) document.head.append(node);
}
export function applyMeta(info: Meta, schema?: object) {
  document.title=info.title;
  meta('meta[name="description"]','name','description',info.description);
  meta('meta[name="robots"]','name','robots',info.index?'index,follow,max-image-preview:large':'noindex,nofollow');
  const canonical=document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (info.path && info.index) {
    const node=canonical ?? document.createElement('link'); node.rel='canonical'; node.href=origin+info.path; if (!node.parentNode) document.head.append(node);
  } else canonical?.remove();
  for (const [key,value] of Object.entries({'og:title':info.title,'og:description':info.description,'og:type':info.type??'website','og:url':info.path?origin+info.path:origin,'og:image':info.image??defaultImage,'og:locale':'tr_TR','og:site_name':site.name})) meta('meta[property="'+key+'"]','property',key,value);
  for (const [key,value] of Object.entries({'twitter:card':'summary_large_image','twitter:title':info.title,'twitter:description':info.description,'twitter:image':info.image??defaultImage})) meta('meta[name="'+key+'"]','name',key,value);
  document.getElementById('mevsim-schema')?.remove();
  if (schema) { const node=document.createElement('script'); node.type='application/ld+json';node.id='mevsim-schema';node.textContent=JSON.stringify(schema);document.head.append(node); }
}
export function SeoHead() {
  const {pathname}=useLocation();
  useEffect(()=>{const meta=pageMeta(pathname,articles);applyMeta(meta,meta.path==='/'||meta.path==='/iletisim'?localBusiness(site):undefined);},[pathname]);
  return null;
}
