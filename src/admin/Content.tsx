import { safeExternalUrl } from '../api/urlSafety';
import type { AnnouncementDto, CreateMevsimAnnouncementCommand, CampaignDto, CreateMevsimCampaignCommand, MevsimCampaignPlacement } from '../api/generated/models';
import { announcements, campaigns, requiredFlag, requiredText, optionalText, localIstanbul, isoIstanbul, displayDate, timeMillis } from './operationsApi';
import { imageUrl, previewUrl, orderNumber } from './catalogApi';
import { CrudSection, type CrudConfig, type FieldProps } from './LiveAdmin';
import { Head } from './shared';

type Orderable={sortOrder:string;isActive:boolean};
function sortDraft(value?:number){
  if(!Number.isInteger(value))throw new Error('Sunucudan sıralama bilgisi eksik döndü.');
  return String(value);
}
function OrderAndActive<T extends Orderable>({draft,patch}:FieldProps<T>){
  return <><label>Sıra<input required type="number" step="1" value={draft.sortOrder} onChange={e=>patch({sortOrder:e.target.value} as Partial<T>)}/></label><div className="mvs-admin-checks"><label><input type="checkbox" checked={draft.isActive} onChange={e=>patch({isActive:e.target.checked} as Partial<T>)}/>Aktif</label></div></>;
}
type AnnouncementDraft=Orderable&{text:string};
function AnnouncementFields({draft,patch}:FieldProps<AnnouncementDraft>){
  return <><label className="mvs-admin-full">Duyuru metni<input required value={draft.text} onChange={e=>patch({text:e.target.value})}/></label><OrderAndActive draft={draft} patch={patch}/><div className="mvs-admin-full mvs-admin-announcement-preview">{draft.text||'Duyuru önizlemesi'}</div></>;
}
const announcementConfig:CrudConfig<AnnouncementDto,AnnouncementDraft,CreateMevsimAnnouncementCommand>={
  title:'Üst duyuru bandı',description:'Aktif duyuruları ve gösterim sırasını yönetin.',singular:'Duyuru',addLabel:'Duyuru ekle',empty:'Henüz duyuru yok.',api:announcements,
  blank:()=>({text:'',isActive:true,sortOrder:'0'}),
  fromDetail:r=>({text:requiredText(r.text,'Duyuru metni'),isActive:requiredFlag(r.isActive),sortOrder:sortDraft(r.sortOrder)}),
  command:d=>({text:requiredText(d.text,'Duyuru metni'),isActive:d.isActive,sortOrder:orderNumber(d.sortOrder)}),
  name:r=>r.text||'Duyuru #'+r.id,summary:r=><span>Sıra: {r.sortOrder??'—'}</span>,Fields:AnnouncementFields,
};
type CampaignDraft=Orderable&{title:string;description:string;placement:MevsimCampaignPlacement;imageUrl:string;buttonText:string;buttonUrl:string;startsAt:string;endsAt:string;originalStart:string|null;originalEnd:string|null};
function originalTime(value:string, original:string|null):string|null{
  if(!value)return null;
  // Keep the exact original timestamp (seconds/offset included) unless the operator edits it.
  return original&&localIstanbul(original)===value?original:isoIstanbul(value);
}
function buttonLink(value:string){
  const raw=value.trim();
  if(!raw)return null;
  if(raw.startsWith('/')&&!raw.startsWith('//')&&!/[\\\x00-\x20]/.test(raw))return raw;
  if(safeExternalUrl(raw))return raw;
  throw new Error('Buton hedefi geçerli bir mağaza yolu veya HTTPS bağlantısı olmalı.');
}
function CampaignFields({draft,patch}:FieldProps<CampaignDraft>){
  const src=previewUrl(draft.imageUrl);
  return <>
    <label>Başlık<input required value={draft.title} onChange={e=>patch({title:e.target.value})}/></label>
    <label>Gösterim yeri<select aria-label="Gösterim yeri" value={draft.placement} onChange={e=>patch({placement:e.target.value as MevsimCampaignPlacement})}><option value="Banner">Ana sayfa banner</option><option value="Popup">Popup</option></select></label>
    <label className="mvs-admin-full">Kampanya metni<textarea rows={3} value={draft.description} onChange={e=>patch({description:e.target.value})}/></label>
    <label>Buton metni<input value={draft.buttonText} onChange={e=>patch({buttonText:e.target.value})}/></label>
    <label>Buton hedefi<input placeholder="/cicekler" list="mvs-admin-campaign-destinations" value={draft.buttonUrl} onChange={e=>patch({buttonUrl:e.target.value})}/></label>
    <datalist id="mvs-admin-campaign-destinations"><option value="/cicekler"/><option value="/iletisim"/><option value="/"/></datalist>
    <label>Başlangıç (Türkiye saati)<input type="datetime-local" value={draft.startsAt} onChange={e=>patch({startsAt:e.target.value})}/></label>
    <label>Bitiş (Türkiye saati)<input type="datetime-local" value={draft.endsAt} onChange={e=>patch({endsAt:e.target.value})}/></label>
    <OrderAndActive draft={draft} patch={patch}/>
    <label className="mvs-admin-full">Görsel adresi<input type="url" value={draft.imageUrl} placeholder="https://…" onChange={e=>patch({imageUrl:e.target.value})}/></label>
    <div className="mvs-admin-full mvs-admin-campaign-preview">{src&&<img className="mvs-admin-live-campaign-img" src={src} alt="Kampanya görseli" referrerPolicy="no-referrer"/>}<small>{draft.placement==='Popup'?'POPUP':'KAMPANYA'}</small><strong>{draft.title||'Kampanya başlığı'}</strong><p>{draft.description||'Kampanya açıklaması'}</p>{draft.buttonUrl&&draft.buttonText&&<span>{draft.buttonText}</span>}</div>
  </>;
}
const campaignConfig:CrudConfig<CampaignDto,CampaignDraft,CreateMevsimCampaignCommand>={
  title:'Kampanyalar ve popup',description:'Banner veya popup seçin, isterseniz yayın başlangıç ve bitişi belirleyin. Revizyon sunucu tarafından yönetilir.',
  singular:'Kampanya',addLabel:'Kampanya ekle',empty:'Henüz kampanya yok.',api:campaigns,
  blank:()=>({title:'',description:'',placement:'Popup',imageUrl:'',buttonText:'',buttonUrl:'',startsAt:'',endsAt:'',originalStart:null,originalEnd:null,isActive:false,sortOrder:'0'}),
  fromDetail:r=>{
    if(r.placement!=='Popup'&&r.placement!=='Banner')throw new Error('Sunucudan geçersiz kampanya yerleşimi döndü.');
    return {title:requiredText(r.title,'Başlık'),description:r.description??'',placement:r.placement,imageUrl:r.imageUrl??'',buttonText:r.buttonText??'',buttonUrl:r.buttonUrl??'',
      startsAt:localIstanbul(r.startsAt),endsAt:localIstanbul(r.endsAt),originalStart:r.startsAt??null,originalEnd:r.endsAt??null,isActive:requiredFlag(r.isActive),sortOrder:sortDraft(r.sortOrder)};
  },
  command:d=>{
    const startsAt=originalTime(d.startsAt,d.originalStart),endsAt=originalTime(d.endsAt,d.originalEnd);
    if(startsAt&&endsAt&&timeMillis(startsAt)>=timeMillis(endsAt))throw new Error('Kampanya bitişi başlangıçtan sonra olmalı.');
    const buttonUrl=buttonLink(d.buttonUrl),buttonText=optionalText(d.buttonText);
    if((buttonUrl&&!buttonText)||(!buttonUrl&&buttonText))throw new Error('Buton metni ve hedefi birlikte belirleyin veya ikisini boş bırakın.');
    return {title:requiredText(d.title,'Başlık'),description:optionalText(d.description),placement:d.placement,imageUrl:imageUrl(d.imageUrl),buttonText,buttonUrl,startsAt,endsAt,isActive:d.isActive,sortOrder:orderNumber(d.sortOrder)};
  },
  name:r=>r.title||'Kampanya #'+r.id,summary:r=><><span>{r.placement==='Banner'?'Banner':r.placement==='Popup'?'Popup':'—'}</span><span>Sıra: {r.sortOrder??'—'}</span><span>Revizyon: {r.revision??'—'}</span>{(r.startsAt||r.endsAt)&&<span>{displayDate(r.startsAt)} – {displayDate(r.endsAt)}</span>}</>,
  Fields:CampaignFields,setImage:(d,url)=>({...d,imageUrl:url}),
};
export function ContentPage(){
  return <><Head title="Duyuru ve kampanyalar" desc="Üst duyuru bandını, ana sayfa kampanyalarını ve açılır pencereleri yönetin."/><p className="mvs-admin-muted">Aktif duyuru ve kampanyalar, yayın ayarlarına göre müşteri mağazasında gösterilir.</p><CrudSection config={announcementConfig}/><CrudSection config={campaignConfig}/></>;
}
