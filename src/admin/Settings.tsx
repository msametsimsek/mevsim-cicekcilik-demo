import { useState, type FormEvent } from 'react';
import type {
  BankAccountDto, CreateMevsimBankAccountCommand, DeliveryZoneDto, CreateMevsimDeliveryZoneCommand,
  DeliverySlotDto, CreateMevsimDeliverySlotCommand, DeliverySettingsDto, UpdateMevsimDeliverySettingCommand,
} from '../api/generated/models';
import { banks, zones, slots, getDeliverySettings, saveDeliverySettings, nonnegativeCents, requiredFlag, requiredText, displayAmount } from './operationsApi';
import { centsToPrice, orderNumber } from './catalogApi';
import { CrudSection, type CrudConfig, type FieldProps, Loading, ReadError, useRead, useWrite } from './LiveAdmin';
import { Head, Notice } from './shared';

type Ordered = { sortOrder:string; isActive:boolean };
function orderDraft(value?: number) {
  if (!Number.isInteger(value)) throw new Error('Sunucudan sıralama bilgisi eksik döndü.');
  return String(value);
}
function orderFields<T extends Ordered>({draft,patch}:FieldProps<T>) {
  return <><label>Sıra<input required type="number" step="1" value={draft.sortOrder} onChange={e=>patch({sortOrder:e.target.value} as Partial<T>)}/></label><div className="mvs-admin-checks"><label><input type="checkbox" checked={draft.isActive} onChange={e=>patch({isActive:e.target.checked} as Partial<T>)}/>Aktif</label></div></>;
}

type BankDraft = Ordered & { bankName:string; accountName:string; iban:string; verified:boolean };
function BankFields({draft,patch}:FieldProps<BankDraft>) {
  return <><label>Banka adı<input required value={draft.bankName} onChange={e=>patch({bankName:e.target.value,verified:false})}/></label><label>Hesap sahibi<input required value={draft.accountName} onChange={e=>patch({accountName:e.target.value,verified:false})}/></label><label className="mvs-admin-full">IBAN<input required value={draft.iban} placeholder="TR…" autoComplete="off" spellCheck={false} onChange={e=>patch({iban:e.target.value,verified:false})}/></label>{orderFields({draft,patch})}<div className="mvs-admin-checks mvs-admin-full"><label><input type="checkbox" required checked={draft.verified} onChange={e=>patch({verified:e.target.checked})}/>Banka ve hesap bilgilerini doğruladım.</label></div></>;
}
const bankConfig:CrudConfig<BankAccountDto,BankDraft,CreateMevsimBankAccountCommand>={
  title:'Banka hesapları',description:'Gerçek havale hesaplarını ekleyin ve yönetin. Aktif hesaplar sipariş sırasında müşterilere sunulur.',
  singular:'Banka hesabı',addLabel:'Hesap ekle',empty:'Henüz banka hesabı yok.',api:banks,
  blank:()=>({bankName:'',accountName:'',iban:'',sortOrder:'0',isActive:true,verified:false}),
  fromDetail:r=>({bankName:requiredText(r.bankName,'Banka adı'),accountName:requiredText(r.accountName,'Hesap sahibi'),iban:requiredText(r.iban,'IBAN'),sortOrder:orderDraft(r.sortOrder),isActive:requiredFlag(r.isActive),verified:false}),
  command:d=>{
    if(!d.verified)throw new Error('Banka ve hesap bilgilerini doğrulayın.');
    const iban=d.iban.replace(/\s/g,'').toUpperCase();
    if(!/^TR\d{24}$/.test(iban))throw new Error('Geçerli TR IBAN biçimini girin.');
    return {bankName:requiredText(d.bankName,'Banka adı'),accountName:requiredText(d.accountName,'Hesap sahibi'),iban,sortOrder:orderNumber(d.sortOrder),isActive:d.isActive};
  },
  name:r=>r.bankName||'Banka hesabı #'+r.id,
  summary:r=><><span>{r.accountName||'—'}</span><span>{r.iban?'TR •••• '+r.iban.slice(-4):'—'}</span><span>Sıra: {r.sortOrder??'—'}</span></>,
  Fields:BankFields,deleteNotice:'Hesap yeni havale seçimlerinden kaldırılır. Eski siparişlerin banka bilgileri sunucudaki sipariş kaydından okunur.',
};
type ZoneDraft = Ordered & { name:string; fee:string };
function ZoneFields({draft,patch}:FieldProps<ZoneDraft>) {
  return <><label>Bölge adı<input required value={draft.name} onChange={e=>patch({name:e.target.value})}/></label><label>Teslimat ücreti (TL)<input required inputMode="decimal" value={draft.fee} onChange={e=>patch({fee:e.target.value})}/></label>{orderFields({draft,patch})}</>;
}
const zoneConfig:CrudConfig<DeliveryZoneDto,ZoneDraft,CreateMevsimDeliveryZoneCommand>={
  title:'Teslimat bölgeleri',singular:'Teslimat bölgesi',addLabel:'Bölge ekle',empty:'Henüz teslimat bölgesi yok.',api:zones,
  blank:()=>({name:'',fee:'0',sortOrder:'0',isActive:true}),
  fromDetail:r=>({name:requiredText(r.name,'Bölge adı'),fee:centsToPrice(r.deliveryFee!),sortOrder:orderDraft(r.sortOrder),isActive:requiredFlag(r.isActive)}),
  command:d=>({name:requiredText(d.name,'Bölge adı'),deliveryFee:nonnegativeCents(d.fee),sortOrder:orderNumber(d.sortOrder),isActive:d.isActive}),
  name:r=>r.name||'Bölge #'+r.id,summary:r=><><span>{displayAmount(r.deliveryFee)}</span><span>Sıra: {r.sortOrder??'—'}</span></>,
  Fields:ZoneFields,deleteNotice:'Bölge yeni teslimat seçimlerinden kaldırılır. Sunucunun iş kuralları uygulanır.',
};
type SlotDraft={startTime:string;endTime:string;isActive:boolean};
function normalizeTime(value:unknown) {
  if(typeof value!=='string'||!/^([01]\d|2[0-3]):[0-5]\d(?::00)?$/.test(value))throw new Error('Saat bilgisi HH:mm biçiminde olmalı.');
  return value.slice(0,5);
}
function SlotFields({draft,patch}:FieldProps<SlotDraft>){
  return <><label>Başlangıç saati<input type="time" required value={draft.startTime} onChange={e=>patch({startTime:e.target.value})}/></label><label>Bitiş saati<input type="time" required value={draft.endTime} onChange={e=>patch({endTime:e.target.value})}/></label><div className="mvs-admin-checks mvs-admin-full"><label><input type="checkbox" checked={draft.isActive} onChange={e=>patch({isActive:e.target.checked})}/>Aktif</label></div></>;
}
const slotConfig:CrudConfig<DeliverySlotDto,SlotDraft,CreateMevsimDeliverySlotCommand>={
  title:'Teslimat saat aralıkları',description:'Çakışan saat aralıkları sunucu tarafından reddedilir.',singular:'Saat aralığı',addLabel:'Saat aralığı ekle',empty:'Henüz saat aralığı yok.',api:slots,
  blank:()=>({startTime:'',endTime:'',isActive:true}),
  fromDetail:r=>({startTime:normalizeTime(r.startTime),endTime:normalizeTime(r.endTime),isActive:requiredFlag(r.isActive)}),
  command:d=>{const startTime=normalizeTime(d.startTime),endTime=normalizeTime(d.endTime);if(startTime>=endTime)throw new Error('Bitiş saati başlangıçtan sonra olmalı.');return {startTime,endTime,isActive:d.isActive};},
  name:r=>(r.startTime?.slice(0,5)||'—')+' – '+(r.endTime?.slice(0,5)||'—'),summary:()=>null,Fields:SlotFields,
};
type SettingsDraft={freeDeliveryEnabled:boolean;freeDeliveryThreshold:string;pickupEnabled:boolean;deliveryEnabled:boolean;minLeadMinutes:string;maxDaysAhead:string};
function SettingsForm({initial,onSaved,onReload}:{initial:Required<DeliverySettingsDto>;onSaved:()=>void;onReload:()=>void}){
  const [draft,setDraft]=useState<SettingsDraft>(()=>({...initial,freeDeliveryThreshold:centsToPrice(initial.freeDeliveryThreshold),minLeadMinutes:String(initial.minLeadMinutes),maxDaysAhead:String(initial.maxDaysAhead)}));
  const write=useWrite();
  const patch=(p:Partial<SettingsDraft>)=>setDraft(v=>({...v,...p}));
  function submit(e:FormEvent){
    e.preventDefault();
    void write.run(async()=>{
      const minLeadMinutes=orderNumber(draft.minLeadMinutes),maxDaysAhead=orderNumber(draft.maxDaysAhead);
      if(minLeadMinutes<0||maxDaysAhead<0)throw new Error('Teslimat süreleri negatif olamaz.');
      const command:UpdateMevsimDeliverySettingCommand={freeDeliveryEnabled:draft.freeDeliveryEnabled,freeDeliveryThreshold:nonnegativeCents(draft.freeDeliveryThreshold),pickupEnabled:draft.pickupEnabled,deliveryEnabled:draft.deliveryEnabled,minLeadMinutes,maxDaysAhead};
      await saveDeliverySettings(command);
    },onSaved);
  }
  return <form className="mvs-admin-content-card" onSubmit={submit}><fieldset className="mvs-admin-form-grid mvs-admin-live-fieldset" disabled={write.busy||write.uncertain}>
    <div className="mvs-admin-checks mvs-admin-full"><label><input type="checkbox" checked={draft.deliveryEnabled} onChange={e=>patch({deliveryEnabled:e.target.checked})}/>Adrese teslimat</label><label><input type="checkbox" checked={draft.pickupEnabled} onChange={e=>patch({pickupEnabled:e.target.checked})}/>Mağazadan teslim alma</label></div>
    {!draft.deliveryEnabled&&!draft.pickupEnabled&&<p className="mvs-admin-full auth-notice">Her iki teslimat yöntemi kapalı. Yeni API siparişlerinde teslimat seçilemeyebilir.</p>}
    <div className="mvs-admin-checks mvs-admin-full"><label><input type="checkbox" checked={draft.freeDeliveryEnabled} onChange={e=>patch({freeDeliveryEnabled:e.target.checked})}/>Ücretsiz teslimat etkin</label></div>
    <label>Ücretsiz teslimat eşiği (TL)<input inputMode="decimal" required value={draft.freeDeliveryThreshold} onChange={e=>patch({freeDeliveryThreshold:e.target.value})}/></label>
    <label>En az hazırlık süresi (dakika)<input type="number" min="0" step="1" required value={draft.minLeadMinutes} onChange={e=>patch({minLeadMinutes:e.target.value})}/></label>
    <label>En fazla ileri tarih (gün)<input type="number" min="0" step="1" required value={draft.maxDaysAhead} onChange={e=>patch({maxDaysAhead:e.target.value})}/></label>
  </fieldset>{write.error&&<p className="auth-error" role="alert">{write.error}</p>}<div className="mvs-admin-actions"><button type="submit" className="mvs-admin-button" disabled={write.busy||write.uncertain}>{write.busy?'Kaydediliyor…':'Ayarları kaydet'}</button><button type="button" className="mvs-admin-button secondary" disabled={write.busy} onClick={onReload}>Sunucudan yenile</button></div></form>;
}
function GeneralDelivery(){
  const r=useRead(getDeliverySettings);
  const [notice,setNotice]=useState('');
  return <section className="mvs-admin-panel mvs-admin-section"><h2>Genel teslimat ayarları</h2>{notice&&<Notice>{notice}</Notice>}{r.error?<ReadError text={r.error} retry={r.reload}/>:r.loading||!r.data?<Loading/>:<SettingsForm initial={r.data} onSaved={()=>{setNotice('Teslimat ayarları kaydedildi.');r.reload();}} onReload={()=>{setNotice('');r.reload();}}/>}</section>;
}
export function DeliverySettings(){
  return <><Head title="Teslimat" desc="Teslimat yöntemlerini, bölgeleri, ücretleri ve saat aralıklarını yönetin."/><GeneralDelivery/><CrudSection config={zoneConfig}/><CrudSection config={slotConfig}/></>;
}
export function SettingsPage(){
  return <><Head title="Ayarlar" desc="Havale hesapları ve işletme ayarları."/><CrudSection config={bankConfig}/></>;
}
