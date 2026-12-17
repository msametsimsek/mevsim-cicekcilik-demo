import { useCallback, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowUpRight, ChevronLeft, Search } from 'lucide-react';
import type { AdminOrderDto, AdminOrderGetListParams, AdminPaymentGetListParams, MevsimOrderStatus, MevsimPaymentStatus, MevsimDeliveryMode } from '../api/generated/models';
import { PAGE_SIZE, recordId } from './catalogApi';
import {
  listOrders,listPayments,getOrder,changeOrderStatus,confirmPayment,rejectPayment,refundPayment,
  confirmCommand,refundCommand,refundRemaining,nextStatuses,paymentActions,localIstanbul,displayAmount,displayDate,optionalText,type RecordDto,
} from './operationsApi';
import { Loading, ReadError, Pagination, useRead, useWrite } from './LiveAdmin';
import { Head, Badge, Notice, Empty } from './shared';

export const orderLabels: Record<MevsimOrderStatus,string> = {Received:'Alındı',Preparing:'Hazırlanıyor',Ready:'Hazır',Dispatched:'Dağıtımda',Delivered:'Teslim edildi',Cancelled:'İptal edildi'};
export const paymentLabels: Record<MevsimPaymentStatus,string> = {Pending:'Ödeme bekliyor',Paid:'Ödendi',Rejected:'Reddedildi',Refunded:'İade edildi'};
const deliveryLabels:Record<MevsimDeliveryMode,string>={Delivery:'Adrese teslimat',Pickup:'Mağazadan teslim'};
export function OrderBadge({value}:{value?:MevsimOrderStatus}){return <Badge value={value?.toLowerCase()??''}>{value?orderLabels[value]??'—':'—'}</Badge>;}
export function PaymentBadge({value}:{value?:MevsimPaymentStatus}){return <Badge value={value?.toLowerCase()??''}>{value?paymentLabels[value]??'—':'—'}</Badge>;}
function Options<T extends string>({labels}:{labels:Record<T,string>}){return <>{(Object.entries(labels) as [T,string][]).map(([key,label])=><option value={key} key={key}>{label}</option>)}</>;}
function DateFilters({from,to,setFrom,setTo,label}:{from:string;to:string;setFrom:(v:string)=>void;setTo:(v:string)=>void;label:string}){
  return <div className="mvs-admin-live-date-filters"><label>{label} başlangıç<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>{label} bitiş<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></div>;
}
function dateStart(date:string){return date?date+'T00:00:00+03:00':undefined;}
function dateEnd(date:string){return date?date+'T23:59:59.999+03:00':undefined;}
type OrderFilter={search:string;payment:MevsimPaymentStatus|'';status:MevsimOrderStatus|'';mode:MevsimDeliveryMode|'';from:string;to:string;page:number};
function OrderList(){
  const initial:OrderFilter={search:'',payment:'',status:'',mode:'',from:'',to:'',page:0};
  const [draft,setDraft]=useState(initial);
  const [filter,setFilter]=useState(initial);
  const [error,setError]=useState('');
  const patch=(v:Partial<OrderFilter>)=>setDraft(d=>({...d,...v}));
  const request=useCallback(()=>{
    const params:AdminOrderGetListParams={'PageRequest.Page':filter.page,'PageRequest.PageSize':PAGE_SIZE,Search:filter.search||undefined,
      PaymentStatus:filter.payment||undefined,OrderStatus:filter.status||undefined,DeliveryMode:filter.mode||undefined,
      DeliveryDateFrom:dateStart(filter.from),DeliveryDateTo:dateEnd(filter.to)};
    return listOrders(params);
  },[filter]);
  const read=useRead(request);
  function submit(e:FormEvent){e.preventDefault();if(draft.from&&draft.to&&draft.from>draft.to){setError('Başlangıç tarihi bitişten sonra olamaz.');return;}setError('');setFilter({...draft,search:draft.search.trim(),page:0});}
  return <><Head title="Siparişler" desc="Siparişleri arayın, filtreleyin ve teslimat süreçlerini yönetin." action={<button className="mvs-admin-button secondary" disabled={read.loading} onClick={read.reload}>Yenile</button>}/>
    <form className="mvs-admin-filters mvs-admin-live-filters" onSubmit={submit}><label className="mvs-admin-search"><Search size={17}/><input aria-label="Sipariş ara" placeholder="Sipariş no, müşteri veya telefon" value={draft.search} onChange={e=>patch({search:e.target.value})}/></label><button className="mvs-admin-button" type="submit">Filtrele</button>
      <select aria-label="Ödeme durumu" value={draft.payment} onChange={e=>patch({payment:e.target.value as OrderFilter['payment']})}><option value="">Tüm ödemeler</option><Options labels={paymentLabels}/></select>
      <select aria-label="Sipariş durumu" value={draft.status} onChange={e=>patch({status:e.target.value as OrderFilter['status']})}><option value="">Tüm durumlar</option><Options labels={orderLabels}/></select>
      <select aria-label="Teslimat yöntemi" value={draft.mode} onChange={e=>patch({mode:e.target.value as OrderFilter['mode']})}><option value="">Tüm teslimatlar</option><Options labels={deliveryLabels}/></select>
      <button type="button" className="mvs-admin-button secondary" onClick={()=>{setDraft({...initial});setFilter({...initial});setError('');}}>Temizle</button>
      <DateFilters label="Teslimat" from={draft.from} to={draft.to} setFrom={from=>patch({from})} setTo={to=>patch({to})}/>
    </form>{error&&<p className="auth-error" role="alert">{error}</p>}
    {read.error?<ReadError text={read.error} retry={read.reload}/>:read.loading||!read.data?<Loading/>:<><div className="mvs-admin-panel mvs-admin-table-wrap mvs-admin-catalog-table mvs-admin-live-table"><table><thead><tr><th>Sipariş</th><th>Müşteri</th><th>Ödeme</th><th>Durum</th><th>Toplam</th><th>İşlem</th></tr></thead><tbody>{read.data.items.map(o=><tr key={o.id}>
      <td data-label="Sipariş"><div><strong className="mvs-admin-order-no">{o.orderNumber??'—'}</strong><small>{displayDate(o.createdAt)}</small></div></td>
      <td data-label="Müşteri">{o.senderName??'—'}</td><td data-label="Ödeme"><PaymentBadge value={o.paymentStatus}/></td><td data-label="Durum"><OrderBadge value={o.orderStatus}/></td><td data-label="Toplam">{displayAmount(o.totalAmount)}</td><td data-label="İşlem"><Link className="mvs-admin-link" to={'/admin/siparisler/'+o.id}>Detay <ArrowUpRight size={14}/></Link></td>
    </tr>)}</tbody></table>{!read.data.items.length&&<Empty>Henüz eşleşen sipariş yok.</Empty>}</div><Pagination page={read.data} onPage={page=>setFilter(f=>({...f,page}))}/></>}
  </>;
}
type PaymentFilter={search:string;status:MevsimPaymentStatus|'';from:string;to:string;page:number};
function PaymentList(){
  const initial:PaymentFilter={search:'',status:'',from:'',to:'',page:0};
  const [draft,setDraft]=useState(initial),[filter,setFilter]=useState(initial),[error,setError]=useState('');
  const patch=(v:Partial<PaymentFilter>)=>setDraft(d=>({...d,...v}));
  const request=useCallback(()=>{const params:AdminPaymentGetListParams={'PageRequest.Page':filter.page,'PageRequest.PageSize':PAGE_SIZE,Search:filter.search||undefined,Status:filter.status||undefined,DateFrom:dateStart(filter.from),DateTo:dateEnd(filter.to)};return listPayments(params);},[filter]);
  const read=useRead(request);
  function submit(e:FormEvent){e.preventDefault();if(draft.from&&draft.to&&draft.from>draft.to){setError('Başlangıç tarihi bitişten sonra olamaz.');return;}setError('');setFilter({...draft,search:draft.search.trim(),page:0});}
  return <><Head title="Ödemeler" desc="Gerçek havale kayıtlarını inceleyin; banka kontrolünden sonra ödeme işlemlerini kaydedin." action={<button className="mvs-admin-button secondary" disabled={read.loading} onClick={read.reload}>Yenile</button>}/>
    <form className="mvs-admin-filters mvs-admin-live-filters" onSubmit={submit}><label className="mvs-admin-search"><Search size={17}/><input aria-label="Ödeme ara" placeholder="Sipariş no, müşteri veya referans" value={draft.search} onChange={e=>patch({search:e.target.value})}/></label><button className="mvs-admin-button" type="submit">Filtrele</button><select aria-label="Ödeme durumu" value={draft.status} onChange={e=>patch({status:e.target.value as PaymentFilter['status']})}><option value="">Tüm ödemeler</option><Options labels={paymentLabels}/></select><button type="button" className="mvs-admin-button secondary" onClick={()=>{setDraft({...initial});setFilter({...initial});setError('');}}>Temizle</button><DateFilters label="Ödeme kaydı" from={draft.from} to={draft.to} setFrom={from=>patch({from})} setTo={to=>patch({to})}/></form>
    {error&&<p className="auth-error" role="alert">{error}</p>}
    {read.error?<ReadError text={read.error} retry={read.reload}/>:read.loading||!read.data?<Loading/>:<><div className="mvs-admin-panel mvs-admin-table-wrap mvs-admin-catalog-table mvs-admin-live-table"><table><thead><tr><th>Sipariş</th><th>Banka</th><th>Tutar</th><th>Alınan</th><th>Durum</th><th>İşlem</th></tr></thead><tbody>{read.data.items.map(p=><tr key={p.id}><td data-label="Sipariş"><div><strong className="mvs-admin-order-no">{p.orderNumber??'—'}</strong><small>{p.senderName??'—'} · {displayDate(p.createdAt)}</small></div></td><td data-label="Banka">{p.bankName??'—'}</td><td data-label="Tutar">{displayAmount(p.amount)}</td><td data-label="Alınan">{displayAmount(p.receivedAmount)}</td><td data-label="Durum"><PaymentBadge value={p.status}/></td><td data-label="İşlem">{recordId(p.orderId)?<Link className="mvs-admin-link" to={'/admin/odemeler/'+p.orderId}>Detay <ArrowUpRight size={14}/></Link>:'—'}</td></tr>)}</tbody></table>{!read.data.items.length&&<Empty>Henüz eşleşen ödeme yok.</Empty>}</div><Pagination page={read.data} onPage={page=>setFilter(f=>({...f,page}))}/></>}
  </>;
}
export function Orders({payments=false}:{payments?:boolean}){return payments?<PaymentList/>:<OrderList/>;}

type Action={kind:'status';status:MevsimOrderStatus}|{kind:'confirm'|'reject'|'refund'};
function actionTitle(action:Action){
  if(action.kind==='status')return action.status==='Cancelled'?'Siparişi iptal et':orderLabels[action.status]+' olarak işaretle';
  return action.kind==='confirm'?'Ödemeyi onayla':action.kind==='reject'?'Ödemeyi reddet':'İade kaydı oluştur';
}
function ActionForm({order,action,onClose,onSuccess,onReload}:{order:RecordDto<AdminOrderDto>;action:Action;onClose:()=>void;onSuccess:()=>void;onReload:()=>void}){
  const [amount,setAmount]=useState(''),[at,setAt]=useState(''),[reference,setReference]=useState(''),[note,setNote]=useState(''),[verified,setVerified]=useState(false);
  const write=useWrite();
  const monetary=action.kind==='confirm'||action.kind==='refund';
  const remaining=refundRemaining(order.payment);
  function submit(e:FormEvent){
    e.preventDefault();
    void write.run(async()=>{
      if(action.kind==='status'){
        if(!nextStatuses(order).includes(action.status))throw new Error('Bu durum geçişine sunucu izin vermiyor.');
        await changeOrderStatus({id:order.id,status:action.status,note:optionalText(note)});
      }else if(action.kind==='confirm'){
        if(!verified)throw new Error('Banka hesabına giren ödemeyi önce doğrulayın.');
        await confirmPayment(confirmCommand(order,amount,at,reference,note));
      }else if(action.kind==='refund'){
        if(!verified)throw new Error('Gerçek banka iadesini önce doğrulayın.');
        await refundPayment(refundCommand(order,amount,at,note));
      }else{
        if(!paymentActions(order).some(a=>a==='reject'))throw new Error('Bu ödeme reddedilemez.');
        await rejectPayment({orderId:order.id,note:optionalText(note)});
      }
    },onSuccess);
  }
  return <form className="mvs-admin-live-form-action" onSubmit={submit}><h3>{actionTitle(action)}</h3>
    {action.kind==='confirm'&&<p className="mvs-admin-muted">Bankada gerçekleşen havaleyi kontrol edin. Sipariş tutarı: <strong>{displayAmount(order.totalAmount)}</strong>.</p>}
    {action.kind==='refund'&&<p className="mvs-admin-muted">Bu işlem bankadan para göndermez; gerçekleşen iadeyi kaydeder. Kalan alınan tutar: <strong>{displayAmount(remaining)}</strong>.</p>}
    {action.kind==='reject'&&<p className="mvs-admin-muted">Bu ödeme kaydı reddedilecek.</p>}
    {action.kind==='status'&&action.status==='Cancelled'&&<p className="mvs-admin-muted">Bu işlem siparişi iptal eder. Banka iadesi ayrı bir işlemdir.</p>}
    <fieldset className="mvs-admin-live-fieldset mvs-admin-form-grid" disabled={write.busy||write.uncertain}>
      {monetary&&<><label>{action.kind==='confirm'?'Bankaya gelen tutar (TL)':'Gerçekleşen iade tutarı (TL)'}<input required inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)}/></label><label>{action.kind==='confirm'?'Ödeme tarihi':'İade tarihi'} (Türkiye saati)<input type="datetime-local" required max={localIstanbul(new Date().toISOString())} value={at} onChange={e=>setAt(e.target.value)}/></label></>}
      {action.kind==='confirm'&&<label className="mvs-admin-full">Banka işlem referansı<input value={reference} onChange={e=>setReference(e.target.value)}/></label>}
      <label className="mvs-admin-full">İşlem notu<textarea rows={2} value={note} onChange={e=>setNote(e.target.value)}/></label>
      {monetary&&<div className="mvs-admin-checks mvs-admin-full"><label><input required type="checkbox" checked={verified} onChange={e=>setVerified(e.target.checked)}/>{action.kind==='confirm'?'Havalenin banka hesabına geldiğini doğruladım.':'İadenin banka üzerinden gerçekleştiğini doğruladım.'}</label></div>}
    </fieldset>{write.error&&<p className="auth-error" role="alert">{write.error}</p>}
    <div className="mvs-admin-actions"><button type="submit" className={'mvs-admin-button '+(action.kind==='status'&&action.status==='Cancelled'?'danger':'')} disabled={write.busy||write.uncertain}>{write.busy?'İşleniyor…':actionTitle(action)}</button><button type="button" className="mvs-admin-button secondary" disabled={write.busy} onClick={write.uncertain?onReload:onClose}>{write.uncertain?'Detayı yenile ve sonucu kontrol et':'Vazgeç'}</button></div>
  </form>;
}
function Field({label,value}:{label:string;value?:ReactNode}){return <><dt>{label}</dt><dd>{value??'—'}</dd></>;}
function OrderView({order,onReload}:{order:RecordDto<AdminOrderDto>;onReload:(message:string)=>void}){
  const [action,setAction]=useState<Action|null>(null);
  const payment=order.payment, allowed=nextStatuses(order), paymentAllowed=paymentActions(order);
  const success=()=>{setAction(null);onReload('İşlem sunucu tarafından onaylandı.');};
  const showAction=(a:Action)=>setAction(a);
  return <>
    <Head title="Sipariş detayı" desc={(order.orderNumber??'#'+order.id)+' · '+displayDate(order.createdAt)}/>
    <div className="mvs-admin-detail-grid">
      <section className="mvs-admin-panel mvs-admin-section"><h2>Ürünler</h2>
        {order.items?.length?order.items.map((item,i)=><div className="mvs-admin-line" key={item.id??i}><div><strong>{item.quantity??'—'} × {item.productName??'—'}</strong><small>{item.variantName??'—'} · {displayAmount(item.unitPrice)}</small>{item.cardMessage&&<small>Kart notu: {item.cardMessage}</small>}</div><strong>{displayAmount(item.totalPrice)}</strong></div>):<Empty>Ürün kaydı bulunamadı.</Empty>}
        <div className="mvs-admin-line"><span>Ara toplam</span><strong>{displayAmount(order.subtotal)}</strong></div><div className="mvs-admin-line"><span>Teslimat</span><strong>{displayAmount(order.deliveryFee)}</strong></div><div className="mvs-admin-line mvs-admin-total"><strong>Toplam</strong><strong>{displayAmount(order.totalAmount)}</strong></div>
      </section>
      <section className="mvs-admin-panel mvs-admin-section"><h2>Ödeme ve sipariş durumu</h2><div className="mvs-admin-actions"><PaymentBadge value={order.paymentStatus}/><OrderBadge value={order.orderStatus}/></div>
        <dl><Field label="Havale açıklaması" value={order.orderNumber}/><Field label="Banka" value={order.bankAccountSnapshot?.bankName}/><Field label="Hesap sahibi" value={order.bankAccountSnapshot?.accountName}/><Field label="IBAN" value={order.bankAccountSnapshot?.iban}/><Field label="Alınan" value={displayAmount(payment?.receivedAmount)}/><Field label="İade" value={displayAmount(payment?.refundedAmount)}/><Field label="Ödeme tarihi" value={displayDate(payment?.paidAt)}/>{payment?.bankReference&&<Field label="Referans" value={payment.bankReference}/>}<Field label="Onaylayan" value={payment?.confirmedBy}/>{payment?.note&&<Field label="Ödeme notu" value={payment.note}/>}</dl>
        <div className="mvs-admin-actions">{paymentAllowed.some(a=>a==='confirm')&&<button className="mvs-admin-button" disabled={!!action} onClick={()=>showAction({kind:'confirm'})}>Ödemeyi onayla</button>}{paymentAllowed.some(a=>a==='reject')&&<button className="mvs-admin-button secondary" disabled={!!action} onClick={()=>showAction({kind:'reject'})}>Ödemeyi reddet</button>}{paymentAllowed.some(a=>a==='refund')&&<button className="mvs-admin-button secondary" disabled={!!action} onClick={()=>showAction({kind:'refund'})}>İade kaydı oluştur</button>}</div>
        <hr/><h3>Sipariş işlemleri</h3>{allowed.length?<div className="mvs-admin-actions">{allowed.map(status=><button key={status} disabled={!!action} className={'mvs-admin-button '+(status==='Cancelled'?'danger':'')} onClick={()=>showAction({kind:'status',status})}>{status==='Cancelled'?'İptal et':orderLabels[status]+' olarak işaretle'}</button>)}</div>:<p className="mvs-admin-muted">Sunucu bu sipariş için başka durum geçişine izin vermiyor.</p>}
        {action&&<ActionForm key={actionTitle(action)} order={order} action={action} onClose={()=>setAction(null)} onSuccess={success} onReload={()=>{setAction(null);onReload('Önceki işlemin sonucunu güncel kayıttan kontrol edin.');}}/>}
      </section>
      <section className="mvs-admin-panel mvs-admin-section"><h2>Sipariş veren</h2><dl><Field label="Ad soyad" value={order.senderName}/><Field label="Telefon" value={order.senderPhone}/><Field label="Not" value={order.senderNote}/></dl></section>
      <section className="mvs-admin-panel mvs-admin-section"><h2>Teslimat bilgileri</h2><dl><Field label="Yöntem" value={order.deliveryMode?deliveryLabels[order.deliveryMode]:undefined}/><Field label="Bölge" value={order.deliveryZone?.name}/><Field label="Tarih" value={displayDate(order.deliveryDate)}/><Field label="Saat aralığı" value={order.deliverySlot?.startTime&&order.deliverySlot.endTime?order.deliverySlot.startTime+' – '+order.deliverySlot.endTime:undefined}/>{order.deliveryMode==='Delivery'&&<><Field label="Alıcı" value={order.recipientName}/><Field label="Telefon" value={order.recipientPhone}/><Field label="Adres" value={order.deliveryAddress}/></>}</dl></section>
    </div>
    <section className="mvs-admin-panel mvs-admin-section"><h2>Durum geçmişi</h2>{order.statusHistory?.length?<div className="mvs-admin-live-history">{order.statusHistory.map((h,index)=><div className="mvs-admin-live-history-item" key={index}><div className="mvs-admin-actions"><OrderBadge value={h.fromStatus}/><span>→</span><OrderBadge value={h.toStatus}/></div><small className="mvs-admin-muted">{displayDate(h.createdAt)} · {h.userName??'—'}</small>{h.note&&<p>{h.note}</p>}</div>)}</div>:<Empty>Durum geçmişi yok.</Empty>}</section>
  </>;
}
function OrderDetailRecord({id,fromPayments}:{id:number;fromPayments:boolean}){
  const request=useCallback(()=>getOrder(id),[id]);
  const read=useRead(request);
  const [notice,setNotice]=useState('');
  return <><div className="mvs-admin-actions"><Link className="mvs-admin-link" to={fromPayments?'/admin/odemeler':'/admin/siparisler'}><ChevronLeft size={16}/> {fromPayments?'Ödemelere dön':'Siparişlere dön'}</Link></div>
    {notice&&<Notice>{notice}</Notice>}
    {read.error?<ReadError text={read.error} retry={read.reload}/>:read.loading||!read.data?<Loading text="Sipariş detayı yükleniyor…"/>:<OrderView order={read.data} onReload={message=>{setNotice(message);read.reload();}}/>}
  </>;
}
export function OrderDetail({fromPayments=false}:{fromPayments?:boolean}){
  const {id}=useParams();const number=Number(id);
  if(!id||!/^\d+$/.test(id)||!recordId(number))return <Empty>Geçersiz sipariş numarası. <Link to="/admin/siparisler">Listeye dön</Link></Empty>;
  return <OrderDetailRecord key={number} id={number} fromPayments={fromPayments}/>;
}
