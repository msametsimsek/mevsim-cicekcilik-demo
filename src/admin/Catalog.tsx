import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ImageOff, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { describeError } from '../api/response';
import type { AdminProductGetListParams, CreateMevsimCategoryCommand, CreateMevsimProductCommand } from '../api/generated/models';
import { format } from '../components/cart';
import { Badge, Empty, Head, Notice } from './shared';
import {
  blankCategory, blankProduct, blankVariant, categoryCommand, categoryDraft, checkImage,
  deleteCategory, deleteProduct, getCategory, getProduct, IMAGE_TYPES, isUncertain,
  listCategories, listProducts, mutationError, PAGE_SIZE, previewUrl, productCommand,
  productDraft, saveCategory, saveProduct, uploadImage,
  type CatalogCategory, type CatalogProduct, type CategoryDraft, type ProductDraft,
} from './catalogApi';
import './catalog.css';

type Load<T> = { request: () => Promise<T>; data?: T; error?: string };
function useLoad<T>(request: () => Promise<T>) {
  const [state, setState] = useState<Load<T> | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setState(null);
    Promise.resolve().then(request).then(data => {
      if (active) setState({ request, data });
    }).catch(error => { if (active) setState({ request, error: describeError(error) }); });
    return () => { active = false; };
  }, [request, revision]);
  const current = state?.request === request ? state : null;
  return { data: current?.data, error: current?.error, loading: !current,
    reload: () => { setState(null); setRevision(v => v + 1); } };
}

function Loading({ text = 'Veriler yükleniyor…' }: { text?: string }) {
  return <section className="mvs-admin-panel mvs-admin-section" role="status">{text}</section>;
}
function LoadError({ error, retry }: { error: string; retry: () => void }) {
  return <section className="mvs-admin-panel mvs-admin-section"><p className="auth-error" role="alert">{error}</p><button className="mvs-admin-button secondary" onClick={retry}>Tekrar dene</button></section>;
}
function Thumbnail({ url, alt = '' }: { url?: string | null; alt?: string }) {
  const src = previewUrl(url);
  const [failed, setFailed] = useState<string | null>(null);
  return src && failed !== src
    ? <img src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(src)}/>
    : <span className="mvs-admin-catalog-placeholder" aria-label="Görsel yok"><ImageOff size={20}/></span>;
}

function ImageField({ value, file, setFile, setUrl, disabled }: {
  value: string; file: File | null; setFile: (file: File | null) => void; setUrl: (v: string) => void; disabled: boolean;
}) {
  const [localUrl, setLocalUrl] = useState('');
  const [error, setError] = useState('');
  const [failed, setFailed] = useState('');
  useEffect(() => {
    if (!file) { setLocalUrl(''); return; }
    const objectUrl = URL.createObjectURL(file);
    setLocalUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  const src = file ? localUrl : previewUrl(value);
  return <div className="mvs-admin-full mvs-admin-catalog-image">
    <div className="mvs-admin-catalog-preview">
      {src && failed !== src ? <img src={src} alt="Görsel önizlemesi" referrerPolicy="no-referrer" onError={() => setFailed(src)}/> : <ImageOff size={25}/>}
    </div>
    <div className="mvs-admin-catalog-image-fields">
      <label>Görsel yükle <small className="mvs-admin-muted">JPG, PNG, WebP · en fazla 20 MB · otomatik optimize edilir; GIF · 5 MB</small>
        <input type="file" accept={IMAGE_TYPES} disabled={disabled} onChange={e => {
          const selected = e.target.files?.[0];
          e.target.value = '';
          if (!selected) return;
          try { checkImage(selected); setFile(selected); setError(''); }
          catch (err) { setError(describeError(err)); }
        }}/>
      </label>
      {file && <div className="mvs-admin-actions"><span className="mvs-admin-muted">{file.name} · Kaydederken yüklenecek</span><button className="mvs-admin-button secondary" type="button" disabled={disabled} onClick={() => setFile(null)}>Seçimi kaldır</button></div>}
      <label>Mevcut görsel adresi<input type="url" placeholder="https://…" value={value} disabled={disabled || !!file} onChange={e => setUrl(e.target.value)}/></label>
      {error && <p role="alert" className="auth-error">{error}</p>}
    </div>
  </div>;
}

// File upload is deferred until Save. If only the record save fails, retain the returned URL.
function useEditorSave<D extends CategoryDraft, C>(initial: D, toCommand: (draft: D) => C, persist: (command: C) => Promise<unknown>, onSaved: () => void) {
  const [draft, setDraft] = useState(initial);
  const [file, setFile] = useState<File | null>(null);
  const [phase, setPhase] = useState('');
  const [error, setError] = useState('');
  const [locked, setLocked] = useState(false);
  const inFlight = useRef(false);
  const patch = (changes: Partial<D>) => setDraft(previous => ({ ...previous, ...changes }));
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (inFlight.current || locked) return;
    inFlight.current = true;
    setError('');
    try {
      // Validate every form field before uploading a file.
      let command = toCommand(file ? { ...draft, imageUrl: '' } : draft);
      if (file) {
        setPhase('Görsel hazırlanıyor ve yükleniyor…');
        const url = await uploadImage(file);
        patch({ imageUrl: url } as Partial<D>);
        setFile(null);
        command = toCommand({ ...draft, imageUrl: url });
      }
      setPhase('Kaydediliyor…');
      await persist(command);
      onSaved();
    } catch (err) {
      setError(mutationError(err));
      // A timeout, network loss or ambiguous server reply could mean the write committed.
      if (isUncertain(err)) setLocked(true);
    } finally {
      inFlight.current = false;
      setPhase('');
    }
  }
  return { draft, patch, file, setFile, phase, error, locked, submit };
}
function EditorActions({ phase, locked, pendingConfirmation = false, onClose }: { phase: string; locked: boolean; pendingConfirmation?: boolean; onClose: () => void }) {
  return <div className="mvs-admin-actions">
    <button className="mvs-admin-button" type="submit" disabled={!!phase || locked || pendingConfirmation}>{phase || 'Kaydet'}</button>
    <button className="mvs-admin-button secondary" type="button" disabled={!!phase} onClick={onClose}>{locked ? 'Kapat ve listeyi kontrol et' : 'Vazgeç'}</button>
  </div>;
}
function CommonFields({ draft, patch }: { draft: CategoryDraft; patch: (p: Partial<CategoryDraft>) => void }) {
  return <>
    <label>Ad<input required value={draft.name} onChange={e => patch({ name: e.target.value })}/></label>
    <label>Adres adı (slug)<input value={draft.slug} placeholder="Boşsa sunucu oluşturur" onChange={e => patch({ slug: e.target.value })}/></label>
    <label>Sıralama<input type="number" step="1" required value={draft.sortOrder} onChange={e => patch({ sortOrder: e.target.value })}/></label>
  </>;
}
function ProductForm({ initial, categories, id, onClose, onSaved }: {
  initial: ProductDraft; categories: CatalogCategory[]; id?: number; onClose: () => void; onSaved: () => void;
}) {
  const editor = useEditorSave<ProductDraft, CreateMevsimProductCommand>(initial, productCommand, command => saveProduct(command, id), onSaved);
  const { draft, patch, file, setFile, phase, error, locked } = editor;
  const [confirmVariant, setConfirmVariant] = useState<string | null>(null);
  const disabled = !!phase || locked;
  const updateVariant = (key: string, changes: Partial<ProductDraft['variants'][number]>) =>
    patch({ variants: draft.variants.map(v => v.key === key ? { ...v, ...changes } : v) });
  const selectedMissing = draft.categoryIds.filter(value => !categories.some(c => c.id === value));
  return <form className="mvs-admin-panel mvs-admin-section mvs-admin-editor" onSubmit={e => { if (confirmVariant !== null) e.preventDefault(); else void editor.submit(e); }}>
    <div className="mvs-admin-section-head"><h2>{id === undefined ? 'Yeni ürün' : 'Ürün bilgileri'}</h2><button type="button" className="mvs-admin-icon" onClick={onClose} disabled={!!phase} aria-label="Kapat"><X size={20}/></button></div>
    <fieldset className="mvs-admin-form-grid mvs-admin-catalog-fieldset" disabled={disabled}>
      <CommonFields draft={draft} patch={patch}/>
      <label>Renk<input value={draft.color} placeholder="Örn. Kırmızı" onChange={e => patch({ color: e.target.value })}/></label>
      <label className="mvs-admin-full">Kısa açıklama<input value={draft.shortDescription} onChange={e => patch({ shortDescription: e.target.value })}/></label>
      <label className="mvs-admin-full">Açıklama<textarea rows={3} value={draft.description} onChange={e => patch({ description: e.target.value })}/></label>
      <fieldset className="mvs-admin-full mvs-admin-catalog-group"><legend>Kategoriler</legend>
        <div className="mvs-admin-checks">
          {categories.map(c => <label key={c.id}><input type="checkbox" checked={draft.categoryIds.includes(c.id)} onChange={e => patch({ categoryIds: e.target.checked ? [...draft.categoryIds, c.id] : draft.categoryIds.filter(x => x !== c.id) })}/>{c.name}{c.isActive === false ? ' (pasif)' : ''}</label>)}
          {selectedMissing.map(value => <label key={value}><input type="checkbox" checked onChange={() => patch({ categoryIds: draft.categoryIds.filter(x => x !== value) })}/>Kayıt #{value} (listede yok)</label>)}
        </div>
        {!categories.length && !selectedMissing.length && <p className="mvs-admin-muted">Önce Kategoriler ekranından kategori ekleyin.</p>}
      </fieldset>
      <fieldset className="mvs-admin-full mvs-admin-catalog-group"><legend>Varyantlar ve fiyatlar</legend>
        <div className="mvs-admin-catalog-variants">
          {draft.variants.map(v => <div key={v.key} className="mvs-admin-catalog-variant">
            <label>Varyant adı<input required value={v.name} onChange={e => updateVariant(v.key, { name: e.target.value })}/></label>
            <label>Fiyat (TL)<input required inputMode="decimal" value={v.price} onChange={e => updateVariant(v.key, { price: e.target.value })}/></label>
            <label>Sıra<input type="number" step="1" required value={v.sortOrder} onChange={e => updateVariant(v.key, { sortOrder: e.target.value })}/></label>
            <div className="mvs-admin-actions mvs-admin-checks"><label><input type="checkbox" checked={v.isActive} onChange={e => updateVariant(v.key, { isActive: e.target.checked })}/>Aktif</label>
              <button type="button" className="mvs-admin-icon red" disabled={draft.variants.length <= 1} aria-label={v.name + ' varyantını kaldır'} onClick={() => {
                if (v.id === undefined) patch({ variants: draft.variants.filter(x => x.key !== v.key) });
                else setConfirmVariant(v.key);
              }}><Trash2 size={16}/></button>
            </div>
            {confirmVariant === v.key && <div className="mvs-admin-full mvs-admin-catalog-confirm"><p>Bu varyant kaydettiğinizde kaldırılacak.</p><div className="mvs-admin-actions"><button type="button" className="mvs-admin-button danger" onClick={() => { patch({ variants: draft.variants.filter(x => x.key !== v.key) }); setConfirmVariant(null); }}>Kaldır</button><button type="button" className="mvs-admin-button secondary" onClick={() => setConfirmVariant(null)}>Vazgeç</button></div></div>}
          </div>)}
          <button className="mvs-admin-button secondary" type="button" onClick={() => patch({ variants: [...draft.variants, blankVariant('', draft.variants.length)] })}><Plus size={16}/> Varyant ekle</button>
        </div>
      </fieldset>
      <ImageField value={draft.imageUrl} file={file} setFile={setFile} setUrl={imageUrl => patch({ imageUrl })} disabled={disabled}/>
      <label className="mvs-admin-full">Görsel açıklaması (alt metin)<input value={draft.imageAlt} onChange={e => patch({ imageAlt: e.target.value })}/></label>
      <div className="mvs-admin-checks mvs-admin-full"><label><input type="checkbox" checked={draft.isActive} onChange={e => patch({ isActive: e.target.checked })}/>Aktif ürün</label><label><input type="checkbox" checked={draft.isFeatured} onChange={e => patch({ isFeatured: e.target.checked })}/>Öne çıkar</label></div>
    </fieldset>
    {error && <p className="auth-error" role="alert">{error}</p>}
    <EditorActions phase={phase} locked={locked} pendingConfirmation={confirmVariant !== null} onClose={onClose}/>
  </form>;
}
function ProductEdit({ id, categories, onClose, onSaved }: {
  id: number | 'new'; categories: CatalogCategory[]; onClose: () => void; onSaved: () => void;
}) {
  const request = useCallback(async () => id === 'new' ? blankProduct() : productDraft(await getProduct(id)), [id]);
  const detail = useLoad(request);
  if (detail.loading) return <><Loading text="Ürün bilgileri hazırlanıyor…"/><button className="mvs-admin-button secondary" onClick={onClose}>Vazgeç</button></>;
  if (detail.error || !detail.data) return <><LoadError error={detail.error ?? 'Ürün bulunamadı.'} retry={detail.reload}/><button className="mvs-admin-button secondary" onClick={onClose}>Kapat</button></>;
  return <ProductForm id={id === 'new' ? undefined : id} initial={detail.data} categories={categories} onClose={onClose} onSaved={onSaved}/>;
}
function CategoryForm({ id, initial, onClose, onSaved }: { id?: number; initial: CategoryDraft; onClose: () => void; onSaved: () => void }) {
  const editor = useEditorSave<CategoryDraft, CreateMevsimCategoryCommand>(initial, categoryCommand, command => saveCategory(command, id), onSaved);
  const { draft, patch, file, setFile, phase, error, locked } = editor;
  return <form className="mvs-admin-panel mvs-admin-section" onSubmit={editor.submit}>
    <div className="mvs-admin-section-head"><h2>{id === undefined ? 'Yeni kategori' : 'Kategori düzenle'}</h2><button type="button" className="mvs-admin-icon" onClick={onClose} disabled={!!phase} aria-label="Kapat"><X size={20}/></button></div>
    <fieldset className="mvs-admin-form-grid mvs-admin-catalog-fieldset" disabled={!!phase || locked}>
      <CommonFields draft={draft} patch={patch}/>
      <div className="mvs-admin-checks"><label><input type="checkbox" checked={draft.isActive} onChange={e => patch({ isActive: e.target.checked })}/>Aktif kategori</label></div>
      <ImageField value={draft.imageUrl} file={file} setFile={setFile} setUrl={imageUrl => patch({ imageUrl })} disabled={!!phase || locked}/>
    </fieldset>
    {error && <p className="auth-error" role="alert">{error}</p>}
    <EditorActions phase={phase} locked={locked} onClose={onClose}/>
  </form>;
}
function CategoryEdit({ id, onClose, onSaved }: { id: number | 'new'; onClose: () => void; onSaved: () => void }) {
  const request = useCallback(async () => id === 'new' ? blankCategory() : categoryDraft(await getCategory(id)), [id]);
  const detail = useLoad(request);
  if (detail.loading) return <><Loading text="Kategori bilgileri hazırlanıyor…"/><button className="mvs-admin-button secondary" onClick={onClose}>Vazgeç</button></>;
  if (detail.error || !detail.data) return <><LoadError error={detail.error ?? 'Kategori bulunamadı.'} retry={detail.reload}/><button className="mvs-admin-button secondary" onClick={onClose}>Kapat</button></>;
  return <CategoryForm id={id === 'new' ? undefined : id} initial={detail.data} onClose={onClose} onSaved={onSaved}/>;
}

function Status({ active }: { active?: boolean }) {
  return <Badge value={active === true ? 'paid' : active === false ? 'cancelled' : ''}>{active === true ? 'Aktif' : active === false ? 'Pasif' : '—'}</Badge>;
}
function RowActions({ name, disabled, onEdit, onDelete }: { name: string; disabled: boolean; onEdit: () => void; onDelete: () => void }) {
  return <div className="mvs-admin-actions"><button className="mvs-admin-icon" disabled={disabled} aria-label={name + ' düzenle'} onClick={onEdit}><Pencil size={16}/></button><button className="mvs-admin-icon red" disabled={disabled} aria-label={name + ' sil'} onClick={onDelete}><Trash2 size={16}/></button></div>;
}
function DeleteConfirmation({ name, children, busy, onCancel, onConfirm }: { name: string; children: ReactNode; busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  return <section className="mvs-admin-panel mvs-admin-section mvs-admin-catalog-confirm" aria-label="Silme onayı"><h2>{name} silinsin mi?</h2><p>{children}</p><div className="mvs-admin-actions"><button className="mvs-admin-button danger" disabled={busy} onClick={onConfirm}>{busy ? 'Siliniyor…' : 'Sil'}</button><button className="mvs-admin-button secondary" disabled={busy} onClick={onCancel}>Vazgeç</button></div></section>;
}
function useDelete<T extends { id: number; name: string }>(remove: (id: number) => Promise<void>, refresh: () => void) {
  const [target, setTarget] = useState<T | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const pending = useRef(false);
  async function confirm() {
    if (!target || pending.current) return;
    pending.current = true; setBusy(true); setError(''); setNotice('');
    try { await remove(target.id); setNotice('Kayıt silindi.'); }
    catch (e) { setError(mutationError(e)); }
    finally { setTarget(null); pending.current = false; setBusy(false); refresh(); }
  }
  return { target, setTarget, busy, notice, error, confirm, clear: () => { setNotice(''); setError(''); } };
}
function CatalogNotice() {
  return <p className="mvs-admin-muted">Ürün ve kategori değişiklikleri müşteri mağazasına API üzerinden yansır.</p>;
}

export function Products() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState({ search: '', active: '', category: '', page: 0 });
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const [notice, setNotice] = useState('');
  const request = useCallback(() => {
    const params: AdminProductGetListParams = { 'PageRequest.Page': filter.page, 'PageRequest.PageSize': PAGE_SIZE };
    if (filter.search) params.Search = filter.search;
    if (filter.active) params.IsActive = filter.active === 'true';
    if (filter.category) params.CategoryId = Number(filter.category);
    return Promise.all([listProducts(params), listCategories()]);
  }, [filter]);
  const load = useLoad(request);
  const refresh = () => { if (filter.page !== 0) setFilter(v => ({ ...v, page: 0 })); else load.reload(); };
  const deletion = useDelete<CatalogProduct>(deleteProduct, refresh);
  const blocked = editing !== null || deletion.target !== null;
  const data = load.data;
  const page = data?.[0], categories = data?.[1];
  const startEdit = (id: number | 'new') => { deletion.clear(); setNotice(''); setEditing(id); };
  const close = () => { setEditing(null); refresh(); };
  return <>
    <Head title="Ürünler" desc="Ürünleri, varyant fiyatlarını ve yayın durumunu yönetin." action={<button className="mvs-admin-button" disabled={blocked || !categories} onClick={() => startEdit('new')}><Plus size={17}/> Yeni ürün</button>}/>
    <CatalogNotice/>
    {notice && <Notice>{notice}</Notice>}
    {deletion.notice && <Notice>{deletion.notice}</Notice>}{deletion.error && <p className="auth-error" role="alert">{deletion.error}</p>}
    {editing !== null && categories && <ProductEdit key={editing} id={editing} categories={categories} onClose={close} onSaved={() => { setNotice('Ürün kaydedildi.'); close(); }}/>}
    {deletion.target && <DeleteConfirmation name={deletion.target.name} busy={deletion.busy} onCancel={() => deletion.setTarget(null)} onConfirm={deletion.confirm}>Ürün sunucudan soft delete ile kaldırılır. Eski siparişler korunur.</DeleteConfirmation>}
    <form className="mvs-admin-filters mvs-admin-catalog-filters" onSubmit={e => { e.preventDefault(); setFilter(v => ({ ...v, search: query.trim(), page: 0 })); }}>
      <label className="mvs-admin-search"><Search size={17}/><input aria-label="Ürün ara" placeholder="Ürün ara" value={query} disabled={blocked} onChange={e => setQuery(e.target.value)}/></label>
      <button className="mvs-admin-button secondary" disabled={blocked} type="submit">Ara</button>
      <select aria-label="Durum filtresi" value={filter.active} disabled={blocked} onChange={e => setFilter(v => ({ ...v, active: e.target.value, page: 0 }))}><option value="">Tüm durumlar</option><option value="true">Aktif</option><option value="false">Pasif</option></select>
      <select aria-label="Kategori filtresi" value={filter.category} disabled={blocked || !categories} onChange={e => setFilter(v => ({ ...v, category: e.target.value, page: 0 }))}><option value="">Tüm kategoriler</option>{categories?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <button className="mvs-admin-button secondary" type="button" disabled={blocked || load.loading} onClick={load.reload}>Yenile</button>
    </form>
    {load.error ? <LoadError error={load.error} retry={load.reload}/> : load.loading || !page || !categories ? <Loading/> :
      <>
        <div className="mvs-admin-panel mvs-admin-table-wrap mvs-admin-catalog-table"><table><thead><tr><th>Ürün</th><th>Kategoriler</th><th>Başlangıç fiyatı</th><th>Durum</th><th>İşlem</th></tr></thead><tbody>
          {page.items.map(p => <tr key={p.id}>
            <td data-label="Ürün"><div className="mvs-admin-product-cell"><Thumbnail url={p.imageUrl}/><div><strong>{p.name}</strong>{p.isFeatured && <small>Öne çıkan</small>}</div></div></td>
            <td data-label="Kategoriler">{p.categories?.map(c => c.name).filter(Boolean).join(', ') || categories.filter(c => p.categoryIds?.includes(c.id)).map(c => c.name).join(', ') || '—'}</td>
            <td data-label="Başlangıç fiyatı">{typeof p.minPrice === 'number' && Number.isSafeInteger(p.minPrice) ? format(p.minPrice) : '—'}</td>
            <td data-label="Durum"><Status active={p.isActive}/></td>
            <td data-label="İşlem"><RowActions name={p.name} disabled={blocked} onEdit={() => startEdit(p.id)} onDelete={() => { setNotice(''); deletion.clear(); deletion.setTarget(p); }}/></td>
          </tr>)}
        </tbody></table>{!page.items.length && <Empty>Ürün bulunamadı.</Empty>}</div>
        <div className="mvs-admin-actions mvs-admin-catalog-pagination"><span className="mvs-admin-muted">Sayfa {page.index + 1}{typeof page.count === 'number' ? ' · ' + page.count + ' kayıt' : ''}</span><button className="mvs-admin-button secondary" disabled={blocked || !page.hasPrevious} onClick={() => setFilter(v => ({ ...v, page: Math.max(0, page.index - 1) }))}>Önceki</button><button className="mvs-admin-button secondary" disabled={blocked || !page.hasNext} onClick={() => setFilter(v => ({ ...v, page: page.index + 1 }))}>Sonraki</button></div>
      </>}
  </>;
}

export function Categories() {
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const [notice, setNotice] = useState('');
  const load = useLoad(listCategories);
  const deletion = useDelete<CatalogCategory>(deleteCategory, load.reload);
  const blocked = editing !== null || deletion.target !== null;
  const rows = load.data?.filter(c => c.name.toLocaleLowerCase('tr').includes(query.trim().toLocaleLowerCase('tr'))) ?? [];
  const startEdit = (id: number | 'new') => { deletion.clear(); setNotice(''); setEditing(id); };
  const close = () => { setEditing(null); load.reload(); };
  return <>
    <Head title="Kategoriler" desc="Mağaza filtrelerini ve özel gün kategorilerini düzenleyin." action={<button className="mvs-admin-button" disabled={blocked || load.loading || !!load.error} onClick={() => startEdit('new')}><Plus size={17}/> Yeni kategori</button>}/>
    <CatalogNotice/>
    {notice && <Notice>{notice}</Notice>}
    {deletion.notice && <Notice>{deletion.notice}</Notice>}{deletion.error && <p className="auth-error" role="alert">{deletion.error}</p>}
    {editing !== null && <CategoryEdit key={editing} id={editing} onClose={close} onSaved={() => { setNotice('Kategori kaydedildi.'); close(); }}/>}
    {deletion.target && <DeleteConfirmation name={deletion.target.name} busy={deletion.busy} onCancel={() => deletion.setTarget(null)} onConfirm={deletion.confirm}>Aktif ürünleri bulunan kategori sunucu tarafından silinemez.</DeleteConfirmation>}
    <div className="mvs-admin-filters mvs-admin-catalog-filters"><label className="mvs-admin-search"><Search size={17}/><input aria-label="Kategori ara" placeholder="Kategori ara" value={query} disabled={blocked} onChange={e => setQuery(e.target.value)}/></label><button className="mvs-admin-button secondary" disabled={blocked || load.loading} onClick={load.reload}>Yenile</button></div>
    {load.error ? <LoadError error={load.error} retry={load.reload}/> : load.loading ? <Loading/> :
      <div className="mvs-admin-panel mvs-admin-table-wrap mvs-admin-catalog-table"><table><thead><tr><th>Kategori</th><th>Ürün sayısı</th><th>Sıra</th><th>Durum</th><th>İşlem</th></tr></thead><tbody>
        {rows.map(c => <tr key={c.id}><td data-label="Kategori"><div className="mvs-admin-product-cell"><Thumbnail url={c.imageUrl}/><strong>{c.name}</strong></div></td><td data-label="Ürün sayısı">{c.productCount ?? '—'}</td><td data-label="Sıra">{c.sortOrder ?? '—'}</td><td data-label="Durum"><Status active={c.isActive}/></td><td data-label="İşlem"><RowActions name={c.name} disabled={blocked} onEdit={() => startEdit(c.id)} onDelete={() => { setNotice(''); deletion.clear(); deletion.setTarget(c); }}/></td></tr>)}
      </tbody></table>{!rows.length && <Empty>Kategori bulunamadı.</Empty>}</div>}
  </>;
}
