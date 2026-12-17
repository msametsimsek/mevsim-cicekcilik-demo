import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Copy, Landmark } from 'lucide-react';
import { format, useCart, writeCart, type CartItem, readCart } from './cart';
import { banks, deliverySettings, zones, slots, quote, type StoreQuote, type ReceiptOrder } from '../api/storeApi';
import type { CreateMevsimOrderCommand, MevsimDeliveryMode, QuoteMevsimOrderCommand } from '../api/generated/models';
import { useStoreRequest } from '../api/useStoreRequest';
import { describeError } from '../api/response';
import { StoreImage, StoreState } from './StoreState';
import { beginOrder, clearOrderReview, getReceipt, retryOrder, useOrderFlow } from './orderFlow';
import { PrivacyNoticeLink } from '../privacy/PrivacyPages';

const turkeyToday = () => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)?.value).join('-');
};
function datePlus(date: string, days: number) {
  const value = new Date(date + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
const slotLabel = (s?: { startTime?: string; endTime?: string }) => s ? `${s.startTime?.slice(0, 5) ?? ''} – ${s.endTime?.slice(0, 5) ?? ''}` : '';
function CopyField({ label, value }: { label: string; value: string }) {
  const [message, setMessage] = useState('');
  return <div className="receipt-field"><div><small>{label}</small><strong>{value}</strong></div><button type="button" className="receipt-copy" aria-label={`${label} kopyala`} onClick={async () => { try { await navigator.clipboard.writeText(value); setMessage('Kopyalandı'); } catch { setMessage('Metni seçip kopyalayın.'); } }}><Copy size={17}/></button><span role="status">{message}</span></div>;
}
export function Receipt({ order }: { order: ReceiptOrder }) {
  return <section className="wrap receipt-wrap"><div className="receipt"><div className="receipt-heading"><CheckCircle2 size={42}/><h1>Siparişiniz oluşturuldu</h1><span className="receipt-badge">Havale / EFT</span><p>Ödeme kontrolü işletme tarafından yapılır.</p></div>
    <CopyField label="Sipariş numarası" value={order.orderNumber}/>
    <div className="receipt-amount"><small>Ödenecek tutar</small><strong>{format(order.totalAmount)}</strong></div>
    <h2><Landmark size={20}/> Havale / EFT bilgileri</h2>
    <CopyField label="Banka" value={order.bankAccountSnapshot.bankName}/><CopyField label="Hesap sahibi" value={order.bankAccountSnapshot.accountName}/><CopyField label="IBAN" value={order.bankAccountSnapshot.iban}/><CopyField label="Havale açıklaması" value={order.orderNumber}/>
    <p>Havale işleminizin açıklama alanına sipariş numaranızı eksiksiz yazın. Ödeme otomatik onaylanmaz. Sipariş numaranızı ve ödeme bilgilerinizi kaydedin; sayfa yenilenirse bu ekranı geri getiremeyiz.</p>
    {order.deliveryDate && <div className="receipt-field"><div><small>{order.deliveryMode === 'Pickup' ? 'Mağazadan teslim' : 'Teslimat'}</small><strong>{order.deliveryDate.slice(0,10)} · {slotLabel(order.deliverySlot)}</strong></div></div>}
    <Link className="btn btn-brand" to="/cicekler">Alışverişe dön</Link>
  </div></section>;
}
export function ReceiptPage() {
  const flow = useOrderFlow();
  const receipt = flow.phase === 'complete' ? flow.receipt : getReceipt();
  return receipt ? <Receipt order={receipt}/> : <section className="wrap page-intro"><h1>Sipariş bilgisi bu oturumda bulunamadı</h1><p>Sipariş verdiyseniz yeniden oluşturmak yerine işletmeyle iletişime geçin.</p><Link className="btn btn-brand" to="/iletisim">İletişim</Link></section>;
}
type Prepared = { command: CreateMevsimOrderCommand; quote: StoreQuote; cartKey: string; bankName: string; zoneName: string; slotName: string };
const cartKey = (items: CartItem[]) => JSON.stringify(items.map(i => [i.id, i.qty]));
const orderItems = (items: CartItem[]) => items.map(i => ({ productId: i.productId, variantId: i.variantId, quantity: i.qty, cardMessage: i.note || null }));
function QuoteTotals({ value }: { value: StoreQuote }) {
  return <><dl className="composer__lines"><div><dt>Ara toplam</dt><dd>{format(value.subtotal)}</dd></div><div><dt>Teslimat</dt><dd>{format(value.deliveryFee)}</dd></div></dl><p className="composer__total"><span>Toplam</span><output>{format(value.totalAmount)}</output></p>{value.freeDeliveryApplied && <p>Ücretsiz teslimat uygulandı.</p>}</>;
}
function QuoteReview({ summary }: { summary: Prepared }) {
  return <div className="order-preview"><strong>Onay öncesi kontrol</strong>
    {summary.quote.items.map((i,index) => <p key={index}>{i.quantity} × {i.productName} · {i.variantName} · {format(i.totalPrice)}{i.cardMessage && ` · Kart: ${i.cardMessage}`}</p>)}
    <p>{summary.zoneName} · {summary.command.deliveryDate} · {summary.slotName}</p><p>{summary.command.senderName} · {summary.command.senderPhone}</p>
    {summary.command.deliveryMode === 'Delivery' && <p>{summary.command.recipientName} · {summary.command.recipientPhone} · {summary.command.deliveryAddress}</p>}
    {summary.command.senderNote && <p>{summary.command.senderNote}</p>}<p>Banka: {summary.bankName}</p>
  </div>;
}
export function CartCheckout() {
  const items = useCart();
  const flow = useOrderFlow();
  const navigate = useNavigate();
  const initialCommand=flow.phase === 'review' || flow.phase === 'sending' || flow.phase === 'uncertain' ? (flow.phase === 'review' ? flow.command : flow.attempt.command) : undefined;
  const [modeChoice, setMode] = useState<MevsimDeliveryMode | undefined>(() => initialCommand?.deliveryMode);
  const [zone, setZone] = useState(() => initialCommand?.deliveryZoneId ? String(initialCommand.deliveryZoneId) : '');
  const [day, setDay] = useState(() => initialCommand?.deliveryDate?.slice(0,10) ?? '');
  const [slot, setSlot] = useState(() => initialCommand?.deliverySlotId ? String(initialCommand.deliverySlotId) : '');
  const [bankChoice, setBank] = useState(() => initialCommand?.bankAccountId ? String(initialCommand.bankAccountId) : '');
  const [summary, setSummary] = useState<Prepared>();
  const [status, setStatus] = useState('');
  const [quoting, setQuoting] = useState(false);
  const quoteRequest = useRef<AbortController | null>(null);
  const pending = flow.phase === 'sending' || flow.phase === 'uncertain';
  const locked = quoting || pending;
  const settingsResult = useStoreRequest('delivery-settings', deliverySettings);
  const settings = settingsResult.data;
  const mode = modeChoice && ((modeChoice === 'Delivery' && settings?.deliveryEnabled) || (modeChoice === 'Pickup' && settings?.pickupEnabled)) ? modeChoice :
    settings?.deliveryEnabled ? 'Delivery' : settings?.pickupEnabled ? 'Pickup' : undefined;
  const delivery = mode === 'Delivery';
  const zoneResult = useStoreRequest(delivery ? 'delivery-zones' : null, zones);
  const bankResult = useStoreRequest('banks', banks);
  const zoneValue = zoneResult.data?.find(z => String(z.id) === zone);
  const bank = bankResult.data?.find(b => String(b.id) === bankChoice) ?? bankResult.data?.[0];
  const today = turkeyToday();
  const maxDay = settings ? datePlus(today, settings.maxDaysAhead) : today;
  const validDay = !!day && day >= today && day <= maxDay;
  const slotParams = { Date: day, ZoneId: delivery ? zoneValue?.id : undefined, Mode: mode };
  const slotResult = useStoreRequest(mode && validDay && (!delivery || zoneValue) ? JSON.stringify(slotParams) : null, signal => slots(slotParams, signal));
  const slotValue = slotResult.data?.find(s => String(s.id) === slot);
  const activeSummary = flow.phase === 'review'
    ? { command: flow.command, quote: flow.quote, cartKey: cartKey(items),
        bankName: bankResult.data?.find(b => b.id === flow.command.bankAccountId)?.bankName ?? 'Seçilen hesap',
        zoneName: flow.command.deliveryMode === 'Pickup' ? 'Mağazadan teslim' : zoneResult.data?.find(z => z.id === flow.command.deliveryZoneId)?.name ?? 'Seçilen bölge',
        slotName: slotLabel(slotResult.data?.find(s => s.id === flow.command.deliverySlotId)) || 'Seçilen saat aralığı' }
    : flow.phase === 'idle' && summary?.cartKey === cartKey(items) ? summary : undefined;
  useEffect(() => () => { quoteRequest.current?.abort(); quoteRequest.current = null; }, []);
  useEffect(() => {
    if (flow.phase === 'complete') navigate('/siparis-tamamlandi', { replace: true });
  }, [flow.phase, navigate]);
  function invalidate() {
    setSummary(undefined); setStatus(''); clearOrderReview();
  }
  function editCart(next: CartItem[]) { writeCart(next); invalidate(); }
  async function prepare(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (quoteRequest.current || pending || !mode || !settings || !slotValue || !bank || !validDay || (delivery && !zoneValue)) {
      setStatus('Teslimat, saat ve banka seçimini kontrol edin.'); return;
    }
    const form = new FormData(e.currentTarget);
    const get = (key: string) => String(form.get(key) ?? '').trim();
    if (!get('sender') || !get('phone') || (delivery && (!get('recipient') || !get('recipientPhone') || !get('address')))) {
      setStatus('Zorunlu alanları doldurun.'); return;
    }
    const quoteCommand: QuoteMevsimOrderCommand = { items: orderItems(items), deliveryMode: mode, deliveryZoneId: delivery ? zoneValue?.id : null, deliveryDate: day, deliverySlotId: slotValue.id };
    const command: CreateMevsimOrderCommand = { ...quoteCommand, deliveryDate: day, deliverySlotId: slotValue.id, bankAccountId: bank.id,
      senderName: get('sender'), senderPhone: get('phone'), senderNote: get('note') || null,
      recipientName: delivery ? get('recipient') : null, recipientPhone: delivery ? get('recipientPhone') : null, deliveryAddress: delivery ? get('address') : null };
    invalidate();
    setQuoting(true);
    const controller = new AbortController();
    quoteRequest.current = controller;
    const timer = setTimeout(() => controller.abort(new DOMException('Timeout', 'TimeoutError')), 15000);
    const key = cartKey(items);
    try {
      const value = await quote(quoteCommand, controller.signal);
      if (quoteRequest.current !== controller) return;
      if (key !== cartKey(readCart())) { setStatus('Sepet değişti, özeti yeniden hazırlayın.'); return; }
      setSummary({ command, quote: value, cartKey: key, bankName: bank.bankName, zoneName: delivery ? zoneValue!.name : 'Mağazadan teslim', slotName: slotLabel(slotValue) });
      setStatus('Güncel tutarı kontrol edip siparişinizi onaylayın.');
    } catch (error) { if (quoteRequest.current === controller) setStatus(describeError(error)); }
    finally { clearTimeout(timer); if (quoteRequest.current === controller) { quoteRequest.current = null; setQuoting(false); } }
  }
  function confirm() {
    if (!activeSummary || locked) return;
    try {
      if (activeSummary.cartKey !== cartKey(readCart())) throw new Error('Sepet değişti. Özeti yeniden hazırlayın.');
      if (!bankResult.data?.some(b => b.id === activeSummary.command.bankAccountId)) throw new Error('Banka hesabı artık seçilebilir değil. Özeti yeniden hazırlayın.');
      beginOrder(activeSummary.command, activeSummary.quote);
    } catch (error) { setStatus(describeError(error)); }
  }
  if (flow.phase === 'complete') return <Receipt order={flow.receipt}/>;
  if (!items.length && !pending) return <section className="wrap cart"><div className="cart__empty"><h2>Sepetin henüz boş.</h2><Link className="btn btn-brand" to="/cicekler">Çiçekleri keşfet</Link></div></section>;
  const estimated = items.reduce((sum,i) => sum + i.price * i.qty, 0);
  const ready = !!mode && !!slotValue && !!bank && validDay && (!delivery || !!zoneValue) && !locked;
  return <div className="wrap cart"><form className="cart__layout" onSubmit={prepare} onChange={invalidate}>
    <div className="cart__main">
      <section className="cart__step"><h2>Sepetindeki çiçekler</h2><ul className="cart__items">{items.map(i => <li className="cart-line" key={i.id}>
        <div className="store-cart-product"><StoreImage url={i.imageUrl}/><div><p className="cart-line__name">{i.name}</p><p className="cart-line__detail">{i.detail}{i.note && ` · Kart: ${i.note}`}</p></div></div>
        <p className="cart-line__price">{format(i.price * i.qty)}</p>
        <div className="cart-line__actions"><div className="stepper"><button type="button" className="stepper__btn" aria-label="Adet azalt" disabled={locked || i.qty === 1} onClick={() => editCart(items.map(x => x.id === i.id ? { ...x, qty: x.qty - 1 } : x))}>−</button><input aria-label="Adet" readOnly value={i.qty}/><button type="button" className="stepper__btn" aria-label="Adet artır" disabled={locked || i.qty === 20} onClick={() => editCart(items.map(x => x.id === i.id ? { ...x, qty: x.qty + 1 } : x))}>+</button></div><button type="button" className="cart-line__remove" disabled={locked} onClick={() => editCart(items.filter(x => x.id !== i.id))}>Kaldır</button></div>
      </li>)}</ul><p className="store-muted">Buradaki tutarlar sepete ekleme anındaki fiyatlardır. Kesin fiyat sunucudan gelen sipariş özetinde gösterilir.</p></section>
      <fieldset className="cart__step" disabled={locked}><legend>Teslimat yöntemi</legend>
        <PrivacyNoticeLink context="order"/>
        <StoreState loading={settingsResult.loading} error={settingsResult.error} retry={settingsResult.retry} empty={settings && !mode ? 'Şu anda sipariş kabul edilmiyor.' : undefined}/>
        <div className="cart__modes">{settings?.deliveryEnabled && <label className="mode"><input type="radio" name="method" checked={delivery} onChange={() => { setMode('Delivery'); setSlot(''); }}/><span><strong>Adrese teslim</strong><small>Bölgeye göre ücret</small></span></label>}{settings?.pickupEnabled && <label className="mode"><input type="radio" name="method" checked={mode === 'Pickup'} onChange={() => { setMode('Pickup'); setSlot(''); }}/><span><strong>Mağazadan teslim</strong><small>Mağazadan alın</small></span></label>}</div>
        {delivery && <><StoreState loading={zoneResult.loading} error={zoneResult.error} retry={zoneResult.retry} empty={zoneResult.data?.length === 0 ? 'Teslimat bölgesi bulunmuyor.' : undefined}/>
          <div className="cart__grid"><label className="cart__field">Bölge<select required value={zone} onChange={e => { setZone(e.target.value); setSlot(''); }}><option value="">Bölge seç</option>{zoneResult.data?.map(z => <option key={z.id} value={z.id}>{z.name} · {format(z.deliveryFee)}</option>)}</select></label>
            <label className="cart__field">Adres<input name="address" defaultValue={initialCommand?.deliveryAddress ?? ''} required maxLength={500}/></label><label className="cart__field">Alıcı adı<input name="recipient" defaultValue={initialCommand?.recipientName ?? ''} required maxLength={100}/></label><label className="cart__field">Alıcı telefonu<input name="recipientPhone" defaultValue={initialCommand?.recipientPhone ?? ''} type="tel" required maxLength={30}/></label>
          </div></>}
      </fieldset>
      <fieldset className="cart__step" disabled={locked || !mode}><legend>Tarih ve saat</legend><div className="cart__grid"><label className="cart__field">Teslimat tarihi<input type="date" min={today} max={maxDay} value={day} required onChange={e => { setDay(e.target.value); setSlot(''); }}/></label>
        <label className="cart__field">Saat aralığı<select required disabled={!slotResult.data?.length} value={slot} onChange={e => setSlot(e.target.value)}><option value="">Saat seç</option>{slotResult.data?.map(s => <option key={s.id} value={s.id}>{slotLabel(s)}</option>)}</select></label></div>
        <StoreState loading={slotResult.loading} error={slotResult.error} retry={slotResult.retry} empty={slotResult.data?.length === 0 ? 'Seçilen gün için uygun saat bulunmuyor.' : undefined}/>
        {!slotResult.loading && !slotResult.data && !slotResult.error && <p className="store-muted">Müsait saatleri görmek için tarih {delivery ? 've bölge ' : ''}seçin.</p>}
      </fieldset>
      <fieldset className="cart__step" disabled={locked}><legend>Sipariş veren</legend><div className="cart__grid">
        <label className="cart__field">Ad soyad<input name="sender" defaultValue={initialCommand?.senderName ?? ''} required autoComplete="name" maxLength={100}/></label><label className="cart__field">Telefon<input name="phone" defaultValue={initialCommand?.senderPhone ?? ''} type="tel" required autoComplete="tel" maxLength={30}/></label><label className="cart__field">Sipariş notu<textarea name="note" defaultValue={initialCommand?.senderNote ?? ''} rows={3} maxLength={300}/></label>
      </div></fieldset>
    </div>
    <aside className="cart__summary"><h2>Sipariş özeti</h2>
      {activeSummary ? <QuoteTotals value={activeSummary.quote}/> : pending ? <QuoteTotals value={flow.quote}/> : <><dl className="composer__lines"><div><dt>Tahmini ara toplam</dt><dd>{format(estimated)}</dd></div><div><dt>Teslimat</dt><dd>Özette hesaplanacak</dd></div></dl><p className="composer__total"><span>Kesin toplam</span><output>—</output></p></>}
      <p>Ödeme yöntemi: Havale / EFT</p>
      <StoreState loading={bankResult.loading} error={bankResult.error} retry={bankResult.retry} empty={bankResult.data?.length === 0 ? 'Aktif banka hesabı bulunmuyor.' : undefined}/>
      {!!bankResult.data?.length && <label className="cart__field">Banka hesabı<select disabled={locked} value={bank?.id ?? ''} onChange={e => setBank(e.target.value)}>{bankResult.data.map(b => <option value={b.id} key={b.id}>{b.bankName} · {b.accountName}</option>)}</select></label>}
      {!pending && <button className="btn btn-brand" type="submit" disabled={!ready}>{quoting ? 'Sunucudan hesaplanıyor…' : 'Sipariş özetini hazırla'}</button>}
      {activeSummary && !pending && <><QuoteReview summary={activeSummary}/><button className="btn btn-brand" type="button" disabled={locked} onClick={confirm}>Siparişi onayla</button></>}
      {flow.phase === 'uncertain' && <button type="button" className="btn btn-brand" onClick={retryOrder}>Aynı siparişi doğrula</button>}
      {(flow.phase === 'sending' || flow.phase === 'uncertain' || flow.phase === 'review' || flow.phase === 'rejected') && <p role="status">{flow.message}</p>}
      {status && <p role="status">{status}</p>}
      <p>Havale bilgileri, sipariş sunucuda oluşturulduktan sonra gösterilir.</p>
    </aside>
  </form></div>;
}
