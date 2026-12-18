import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import { describeError } from '../api/response';
import { isUncertain, mutationError, checkImage, uploadImage, IMAGE_TYPES } from './catalogApi';
import type { Crud, RecordDto, Page } from './operationsApi';
import { Badge, Empty, Notice } from './shared';

type ReadState<T> = { request: () => Promise<T>; data?: T; error?: string };
export function useRead<T>(request: () => Promise<T>) {
  const [state, setState] = useState<ReadState<T> | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let alive = true;
    setState(null);
    Promise.resolve().then(request).then(data => { if (alive) setState({ request, data }); })
      .catch(error => { if (alive) setState({ request, error: describeError(error) }); });
    return () => { alive = false; };
  }, [request, revision]);
  const current = state?.request === request ? state : null;
  const reload = useCallback(() => { setState(null); setRevision(v => v+1); }, []);
  return { data: current?.data, error: current?.error, loading: !current, reload };
}
export function ReadError({ text, retry }: { text: string; retry: () => void }) {
  return <div className="mvs-admin-live-read-error"><p className="auth-error" role="alert">{text}</p><button type="button" className="mvs-admin-button secondary" onClick={retry}>Tekrar dene</button></div>;
}
export function Loading({ text = 'Veriler yükleniyor…' }: { text?: string }) {
  return <p className="mvs-admin-live-loading" role="status">{text}</p>;
}
export function ActiveBadge({ active }: { active?: boolean }) {
  return <Badge value={active === true ? 'paid' : active === false ? 'cancelled' : ''}>{active === true ? 'Aktif' : active === false ? 'Pasif' : '—'}</Badge>;
}
export function Pagination<T>({ page, onPage }: { page: Page<T>; onPage: (index:number)=>void }) {
  return <div className="mvs-admin-actions mvs-admin-live-pagination"><span className="mvs-admin-muted">Sayfa {page.index + 1}{typeof page.count === 'number' ? ' · ' + page.count + ' kayıt' : ''}</span><button type="button" className="mvs-admin-button secondary" disabled={!page.hasPrevious} onClick={() => onPage(Math.max(0, page.index - 1))}>Önceki</button><button type="button" className="mvs-admin-button secondary" disabled={!page.hasNext} onClick={() => onPage(page.index + 1)}>Sonraki</button></div>;
}
// Writes are never replayed. Each form guards synchronously against double submission.
export function useWrite() {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [uncertain, setUncertain] = useState(false);
  async function run(task: () => Promise<unknown>, onDone: () => void) {
    if (pending.current || uncertain) return;
    pending.current = true; setBusy(true); setError('');
    try { await task(); onDone(); }
    catch (err) { setError(mutationError(err)); if (isUncertain(err)) setUncertain(true); }
    finally { pending.current = false; setBusy(false); }
  }
  function reset() { if (!pending.current) { setUncertain(false); setError(''); } }
  return { busy, error, uncertain, run, reset };
}

type Identified = { id?: number; isActive?: boolean };
export type FieldProps<D> = { draft: D; patch: (values: Partial<D>) => void };
export type CrudConfig<T extends Identified,D,C> = {
  title: string; description?: string; singular:string; addLabel:string; empty:string;
  api: Crud<T,C>; blank:()=>D; fromDetail:(record:RecordDto<T>)=>D; command:(draft:D)=>C;
  name:(record:RecordDto<T>)=>string; summary:(record:RecordDto<T>)=>ReactNode;
  Fields: (props: FieldProps<D>) => ReactNode;
  deleteNotice?: string;
  setImage?: (draft:D, url:string)=>D;
};
function RecordForm<T extends Identified,D,C>({ config, initial, id, onClose, onSaved }: {
  config: CrudConfig<T,D,C>; initial:D; id?:number; onClose:()=>void; onSaved:()=>void;
}) {
  const [draft,setDraft] = useState(initial);
  const [file,setFile] = useState<File|null>(null);
  const [fileError,setFileError] = useState('');
  const [stage,setStage] = useState('');
  const write=useWrite();
  const patch=(values:Partial<D>)=>setDraft(prev=>({...prev,...values}));
  function submit(e:FormEvent) {
    e.preventDefault();
    void write.run(async()=>{
      let command=config.command(file && config.setImage ? config.setImage(draft,'') : draft);
      if(file && config.setImage) {
        setStage('Görsel hazırlanıyor ve yükleniyor…');
        const url=await uploadImage(file);
        const next=config.setImage(draft,url);
        setDraft(next); setFile(null);
        command=config.command(next);
      }
      setStage('Kaydediliyor…');
      await config.api.save(command,id);
    },onSaved);
  }
  return <form className="mvs-admin-content-card mvs-admin-live-editor" onSubmit={submit}>
    <div className="mvs-admin-section-head"><h3>{id===undefined?'Yeni '+config.singular.toLocaleLowerCase('tr'):config.singular+' düzenle'}</h3><button type="button" className="mvs-admin-icon" aria-label="Kapat" disabled={write.busy} onClick={onClose}><X size={18}/></button></div>
    <fieldset className="mvs-admin-form-grid mvs-admin-live-fieldset" disabled={write.busy||write.uncertain}>
      <config.Fields draft={draft} patch={patch}/>
      {config.setImage && <div className="mvs-admin-full mvs-admin-live-file"><label>Görsel dosyası <small className="mvs-admin-muted">JPG, PNG, WebP · en fazla 20 MB · otomatik optimize edilir; GIF · 5 MB</small><input type="file" accept={IMAGE_TYPES} onChange={e=>{
        const f=e.target.files?.[0];e.target.value='';
        if(!f)return;
        try{checkImage(f);setFile(f);setFileError('');}catch(err){setFileError(describeError(err));}
      }}/></label>{file&&<div className="mvs-admin-actions"><span className="mvs-admin-muted">{file.name} · Kaydederken yüklenecek</span><button className="mvs-admin-button secondary" type="button" onClick={()=>setFile(null)}>Seçimi kaldır</button></div>}{fileError&&<p className="auth-error" role="alert">{fileError}</p>}</div>}
    </fieldset>
    {write.error&&<p className="auth-error" role="alert">{write.error}</p>}
    <div className="mvs-admin-actions"><button type="submit" className="mvs-admin-button" disabled={write.busy||write.uncertain}>{write.busy?(stage||'Kaydediliyor…'):'Kaydet'}</button><button type="button" className="mvs-admin-button secondary" disabled={write.busy} onClick={onClose}>{write.uncertain?'Kapat ve listeyi kontrol et':'Vazgeç'}</button></div>
  </form>;
}
function RecordEditor<T extends Identified,D,C>({ config, id, onClose, onSaved }: {
  config:CrudConfig<T,D,C>; id:number|'new'; onClose:()=>void; onSaved:()=>void;
}) {
  const request=useCallback(async()=>id==='new'?config.blank():config.fromDetail(await config.api.detail(id)),[config,id]);
  const read=useRead(request);
  if(read.loading)return <><Loading text="Kayıt bilgileri hazırlanıyor…"/><button className="mvs-admin-button secondary" onClick={onClose}>Vazgeç</button></>;
  if(read.error||!read.data)return <><ReadError text={read.error??'Kayıt bulunamadı.'} retry={read.reload}/><button className="mvs-admin-button secondary" onClick={onClose}>Kapat</button></>;
  return <RecordForm config={config} initial={read.data} id={id==='new'?undefined:id} onClose={onClose} onSaved={onSaved}/>;
}
export function CrudSection<T extends Identified,D,C>({ config }: { config:CrudConfig<T,D,C> }) {
  const read=useRead(config.api.list);
  const [editing,setEditing]=useState<number|'new'|null>(null);
  const [target,setTarget]=useState<RecordDto<T>|null>(null);
  const [notice,setNotice]=useState('');
  const deletion=useWrite();
  const blocked=editing!==null||target!==null||deletion.busy;
  function startEdit(id:number|'new') { deletion.reset();setNotice('');setEditing(id); }
  function closeEditor(){setEditing(null);read.reload();}
  function clearDelete(){setTarget(null);deletion.reset();read.reload();}
  function confirmDelete(){
    if(!target)return;
    void deletion.run(()=>config.api.remove(target.id),()=>{setTarget(null);setNotice('Kayıt silindi.');read.reload();});
  }
  return <section className="mvs-admin-panel mvs-admin-section">
    <div className="mvs-admin-section-head mvs-admin-live-heading"><h2>{config.title}</h2><div className="mvs-admin-actions"><button type="button" className="mvs-admin-button secondary" disabled={blocked||read.loading} onClick={read.reload}>Yenile</button><button type="button" className="mvs-admin-button" disabled={blocked||read.loading||!!read.error} onClick={()=>startEdit('new')}><Plus size={16}/>{config.addLabel}</button></div></div>
    {config.description&&<p className="mvs-admin-muted">{config.description}</p>}
    {notice&&<Notice>{notice}</Notice>}
    {editing!==null&&<RecordEditor key={editing} config={config} id={editing} onClose={closeEditor} onSaved={()=>{setNotice(config.singular+' kaydedildi.');closeEditor();}}/>}
    {target&&<div className="mvs-admin-catalog-confirm" role="group" aria-label="Silme onayı"><strong>{config.name(target)} silinsin mi?</strong>{config.deleteNotice&&<p>{config.deleteNotice}</p>}{deletion.error&&<p className="auth-error" role="alert">{deletion.error}</p>}<div className="mvs-admin-actions"><button className="mvs-admin-button danger" disabled={deletion.busy||deletion.uncertain} onClick={confirmDelete}>{deletion.busy?'Siliniyor…':'Sil'}</button><button className="mvs-admin-button secondary" disabled={deletion.busy} onClick={clearDelete}>{deletion.uncertain?'Kapat ve yenile':'Vazgeç'}</button></div></div>}
    {read.error?<ReadError text={read.error} retry={read.reload}/>:read.loading?<Loading/>:!read.data?.length?<Empty>{config.empty}</Empty>:
      <div className="mvs-admin-live-records">{read.data.map(row=><article className="mvs-admin-live-record" key={row.id}><div className="mvs-admin-live-record-main"><strong>{config.name(row)}</strong><div className="mvs-admin-live-record-meta">{config.summary(row)}</div></div><ActiveBadge active={row.isActive}/><div className="mvs-admin-actions"><button className="mvs-admin-icon" disabled={blocked} aria-label={config.name(row)+' düzenle'} onClick={()=>startEdit(row.id)}><Pencil size={16}/></button><button className="mvs-admin-icon red" disabled={blocked} aria-label={config.name(row)+' sil'} onClick={()=>{setNotice('');deletion.reset();setTarget(row);}}><Trash2 size={16}/></button></div></article>)}</div>}
  </section>;
}
