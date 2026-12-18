import { Link, useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import { addToCart, format, useCartLocked } from './cart';
import { categories, products, productPath, type StoreProduct } from '../api/storeApi';
import type { ProductSortBy } from '../api/generated/models';
import { useStoreRequest } from '../api/useStoreRequest';
import { StoreImage, StoreState } from './StoreState';

function ProductCard({ product }: { product: StoreProduct }) {
  const [chosen, setChosen] = useState<number>();
  const [status, setStatus] = useState('');
  const locked = useCartLocked();
  const variant = product.variants.find(v => v.id === chosen) ?? product.variants[0];
  const displayName = product.name.toLocaleLowerCase('tr-TR').replace(/(^|\s)\p{L}/gu, letter => letter.toLocaleUpperCase('tr-TR'));
  return <li className="bouquet">
    <Link to={productPath(product)}><StoreImage url={product.imageUrl} alt={product.imageAlt || displayName} className="bouquet__img"/></Link>
    <div className="bouquet__body">
      <h2 className="bouquet__name"><Link to={productPath(product)}>{displayName}</Link></h2>
      {product.shortDescription && <p className="bouquet__text">{product.shortDescription}</p>}
      {variant ? <>
        <fieldset className="bouquet__sizes"><legend className="sr-only">Ürün seçeneği {product.name}</legend>{product.variants.map(v => <label key={v.id} className="size">
          <input type="radio" name={`variant-${product.id}`} checked={variant.id === v.id} onChange={() => { setChosen(v.id); setStatus(''); }}/><span>{v.name}</span>
        </label>)}</fieldset>
        <div className="bouquet__buy"><p className="bouquet__price">{format(variant.price)}</p><button className="btn btn-brand" type="button" disabled={locked} onClick={() => {
          try { addToCart(product, variant); setStatus('Sepete eklendi.'); }
          catch (error) { setStatus(error instanceof Error ? error.message : 'Sepete eklenemedi.'); }
        }}>Sepete ekle</button></div>
      </> : <p>Şu anda satışta seçenek bulunmuyor.</p>}
      {status && <p className="store-item-status" role="status">{status}</p>}
    </div>
  </li>;
}
export function ShopCatalog() {
  const [params, setParams] = useSearchParams();
  const occasion = params.get('occasion') ?? '';
  const [color, setColor] = useState('');
  const [budget, setBudget] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<ProductSortBy>('Default');
  const [page, setPage] = useState(0);
  const categoryResult = useStoreRequest('categories', categories);
  const budgetCents = budget && /^\d+(?:[.,]\d{1,2})?$/.test(budget) ? Math.round(Number(budget.replace(',', '.')) * 100) : undefined;
  const budgetInvalid = !!budget && (budgetCents === undefined || budgetCents > 2147483647);
  const filters = { CategorySlug: occasion || undefined, Color: color.trim() || undefined, Search: query.trim() || undefined,
    MaxPrice: budgetCents || (budgetCents === 0 ? 0 : undefined), SortBy: sort, 'PageRequest.Page': page, 'PageRequest.PageSize': 20 };
  const results = useStoreRequest(budgetInvalid ? null : JSON.stringify(filters), signal => products(filters, signal), 250);
  return <div className="shop wrap">
    <form className="shop-filters" aria-label="Çiçekleri filtrele" onSubmit={e => e.preventDefault()}>
      <div className="shop-filters__field"><label htmlFor="search">Çiçek ara</label><input id="search" className="search-input" value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} placeholder="Örn. gül, lale…"/></div>
      <fieldset className="shop-filters__occasions"><legend>Kategori</legend>
        <StoreState loading={categoryResult.loading} error={categoryResult.error} retry={categoryResult.retry}/>
        <div>{[{ slug: '', name: 'Tümü' }, ...(categoryResult.data ?? [])].map(c => <label key={c.slug || c.name} className="chip">
          <input type="radio" name="occasion" value={c.slug ?? ''} checked={occasion === (c.slug ?? '')} onChange={() => { setPage(0); setParams(c.slug ? { occasion: c.slug } : {}); }}/>{c.name}
        </label>)}</div>
      </fieldset>
      <div className="shop-filters__row">
        <div className="shop-filters__field"><label htmlFor="shop-color">Renk</label><input className="search-input" id="shop-color" value={color} onChange={e => { setColor(e.target.value); setPage(0); }} placeholder="Tümü"/></div>
        <div className="shop-filters__field"><label htmlFor="shop-budget">En yüksek bütçe (TL)</label><input className="search-input" id="shop-budget" inputMode="decimal" value={budget} aria-invalid={budgetInvalid} placeholder="Sınırsız" onChange={e => { setBudget(e.target.value); setPage(0); }}/></div>
        <div className="shop-filters__field"><label htmlFor="shop-sort">Sırala</label><select id="shop-sort" value={sort} onChange={e => { setSort(e.target.value as ProductSortBy); setPage(0); }}><option value="Default">Önerilen</option><option value="Newest">En yeni</option><option value="PriceAsc">Artan fiyat</option><option value="PriceDesc">Azalan fiyat</option><option value="NameAsc">Ada göre</option></select></div>
      </div>
      {results.data && <p className="shop-filters__count" role="status">{results.data.count} ürün</p>}
    </form>
    <StoreState loading={results.loading} error={budgetInvalid ? 'Geçerli bir bütçe girin.' : results.error} retry={budgetInvalid ? undefined : results.retry} empty={results.data?.items.length === 0 ? 'Aramanıza uygun ürün bulunamadı.' : undefined}/>
    {results.data && <><ul className="shop__grid">{results.data.items.map(p => <ProductCard key={p.id} product={p}/>)}</ul>
      {(results.data.hasPrevious || results.data.hasNext) && <div className="store-pagination"><button className="btn btn-outline" type="button" disabled={!results.data.hasPrevious} onClick={() => setPage(p => p - 1)}>Önceki</button><span>Sayfa {page + 1}</span><button className="btn btn-outline" type="button" disabled={!results.data.hasNext} onClick={() => setPage(p => p + 1)}>Sonraki</button></div>}
    </>}
  </div>;
}
