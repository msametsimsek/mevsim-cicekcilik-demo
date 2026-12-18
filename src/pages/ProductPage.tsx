import { Link, useParams } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { addToCart, format, useCartLocked } from '../components/cart';
import { product, type StoreProduct } from '../api/storeApi';
import { useStoreRequest } from '../api/useStoreRequest';
import { StoreImage, StoreState } from '../components/StoreState';
import { applyMeta } from '../seo/SeoHead';
import { origin, brand } from '../seo/metadata';
import { safeImage, productPath } from '../api/storeApi';
import { PrivacyNoticeLink } from '../privacy/PrivacyPages';
function ProductDetail({ item }: { item: StoreProduct }) {
  const [chosen, setChosen] = useState<number>();
  const [note, setNote] = useState('');
  const [status, setStatus] = useState('');
  const locked = useCartLocked();
  const variant = item.variants.find(v => v.id === chosen) ?? item.variants[0];
  return <div className="product-grid">
    <StoreImage url={item.imageUrl} alt={item.imageAlt || item.name} className="store-product-cover" priority/>
    <div className="product-info"><p className="eyebrow">MEVSİM ÇİÇEK KOLEKSİYONU</p><h1>{item.name}</h1>
      <p>{item.description || item.shortDescription}</p>
      {variant ? <><strong className="product-price">{format(variant.price)}</strong><fieldset className="bouquet__sizes"><legend>Ürün seçeneği</legend>
        {item.variants.map(v => <label className="size" key={v.id}><input type="radio" name="variant" checked={variant.id === v.id} onChange={() => { setChosen(v.id); setStatus(''); }}/><span>{v.name}</span></label>)}
      </fieldset><PrivacyNoticeLink context="card"/><label htmlFor="note">Kart mesajı (isteğe bağlı)</label><textarea id="note" rows={3} maxLength={150} value={note} onChange={e => setNote(e.target.value)}/>
      <button className="btn btn-brand" disabled={locked} onClick={() => { try { addToCart(item, variant, note); setStatus('Sepete eklendi.'); } catch (e) { setStatus(e instanceof Error ? e.message : 'Sepete eklenemedi.'); } }}>Sepete ekle</button></> : <p>Bu ürünün satışta olan seçeneği bulunmuyor.</p>}
      <p role="status">{status} {status === 'Sepete eklendi.' && <Link className="link" to="/sepet">Sepeti gör</Link>}</p>
    </div>
  </div>;
}
export function ProductPage() {
  const { id = '' } = useParams();
  const result = useStoreRequest(id ? 'product:' + id : null, signal => product(id, signal));
  useEffect(() => {
    const item = result.data;
    if (!item) {
      if (result.errorStatus === 404) applyMeta({title:'Ürün bulunamadı | '+brand,description:'Ürün bulunamadı.',index:false});
      return;
    }
    const image = safeImage(item.imageUrl);
    const path = productPath(item);
    const description = (item.shortDescription || item.description || item.name + ' – Çorum çiçek siparişi ve teslimat seçenekleri.').slice(0, 170);
    applyMeta({title:item.name+' | Çorum Çiçek Siparişi – '+brand,description,path,image,index:true}, {
      '@context':'https://schema.org','@type':'Product',name:item.name,description,url:origin+path,...(image?{image}:{}),
      ...(item.variants.length ? {offers: item.variants.length===1 ? {'@type':'Offer',price:item.variants[0].price/100,priceCurrency:'TRY',url:origin+path} : {'@type':'AggregateOffer',lowPrice:Math.min(...item.variants.map(v=>v.price))/100,highPrice:Math.max(...item.variants.map(v=>v.price))/100,offerCount:item.variants.length,priceCurrency:'TRY',url:origin+path}} : {})
    });
  },[result.data,result.errorStatus]);
  return <section className="wrap product-page"><Link className="link" to="/cicekler">← Koleksiyona dön</Link>
    <StoreState loading={result.loading} error={result.error} retry={result.retry}/>
    {result.data && <ProductDetail key={result.data.id} item={result.data}/>}
  </section>;
}
