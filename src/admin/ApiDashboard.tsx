import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flower2, Landmark, LayoutDashboard, ShoppingBag } from 'lucide-react';
import { adminDashboardGetRecentOrders, adminDashboardGetSummary } from '../api/generated/mevsim';
import type { DashboardSummaryDto, OrderListItemDto } from '../api/generated/models';
import { authorized } from '../auth/session';
import { describeError } from '../api/response';
import { Head, Empty, Badge } from './shared';
import { recordId } from './catalogApi';

const money = (value?: number) => typeof value === 'number' && Number.isSafeInteger(value) ? new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(value / 100) : '—';
const statusLabels: Record<string, string> = { Received:'Alındı', Preparing:'Hazırlanıyor', Ready:'Hazır', Dispatched:'Dağıtımda', Delivered:'Teslim edildi', Cancelled:'İptal edildi', Pending:'Ödeme bekleniyor', Paid:'Ödendi', Rejected:'Reddedildi', Refunded:'İade edildi' };
const textValue=(value:unknown)=>typeof value==='string'?value:'—';
const countValue=(value:unknown)=>typeof value==='number'&&Number.isSafeInteger(value)?value:'—';
const statusKey=(value:unknown)=>typeof value==='string'?value:'';
const statusText=(value:unknown)=>{const key=statusKey(value);return Object.hasOwn(statusLabels,key)?statusLabels[key]:'—';};
const dateLabel = (value?: string) => typeof value==='string' && Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('tr-TR', {dateStyle:'short',timeStyle:'short',timeZone:'Europe/Istanbul'}).format(new Date(value)) : '—';
type Data = { summary: DashboardSummaryDto; orders: OrderListItemDto[] };
export function ApiDashboard() {
  const [data,setData] = useState<Data | null>(null);
  const [error,setError] = useState('');
  const [attempt,setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setData(null); setError('');
    Promise.all([authorized(adminDashboardGetSummary, true), authorized(options => adminDashboardGetRecentOrders({Limit:10}, options), true)])
      .then(([summary,orders]) => {
        if (!summary || typeof summary !== 'object' || Array.isArray(summary) || !Array.isArray(orders) || orders.some(o=>!o || typeof o!=='object' || Array.isArray(o))) throw new Error('Dashboard yanıtı beklenen biçimde değil.');
        if (active) setData({summary,orders});
      }).catch(err => { if (active) setError(describeError(err)); });
    return () => { active = false; };
  }, [attempt]);
  const heading = <Head title="Genel bakış" desc="Sunucudan alınan güncel işletme verileri." action={<button className="mvs-admin-button secondary" disabled={!data && !error} onClick={() => {setData(null);setError('');setAttempt(v=>v+1);}}>Yenile</button>}/>;
  if (error) return <>{heading}<section className="mvs-admin-panel mvs-admin-section"><p className="auth-error" role="alert">{error}</p><button className="mvs-admin-button auth-retry" onClick={() => {setError('');setAttempt(v=>v+1);}}>Tekrar dene</button></section></>;
  if (!data) return <>{heading}<section className="mvs-admin-panel mvs-admin-section" role="status">Veriler yükleniyor…</section></>;
  const {summary,orders}=data;
  const metrics=[['Toplam sipariş',countValue(summary.totalOrderCount),ShoppingBag],['Ödeme bekleyen',countValue(summary.pendingPaymentCount),Landmark],['Onaylı ödeme toplamı',money(summary.approvedPaymentTotal),LayoutDashboard],['Aktif ürün',countValue(summary.activeProductCount),Flower2],['Bugünkü sipariş',countValue(summary.todayOrderCount),ShoppingBag],['Bugünkü ciro',money(summary.todayRevenue),Landmark],['Hazırlanan',countValue(summary.preparingOrderCount),ShoppingBag],['İade toplamı',money(summary.refundedTotal),LayoutDashboard]] as const;
  return <>{heading}<div className="mvs-admin-metrics">{metrics.map(([label,val,Icon])=><div className="mvs-admin-panel mvs-admin-metric" key={label}><div><span>{label}</span><Icon size={19}/></div><strong>{val}</strong></div>)}</div><div className="mvs-admin-section-head"><h2>Son siparişler</h2><span className="mvs-admin-muted">API · Son 10 kayıt</span></div><div className="mvs-admin-panel mvs-admin-table-wrap mvs-admin-catalog-table">{orders.length ? <table><thead><tr><th>Sipariş</th><th>Ödeme</th><th>Durum</th><th>Toplam</th><th>İşlem</th></tr></thead><tbody>{orders.map((o,i)=><tr key={recordId(o.id)?o.id:i}><td data-label="Sipariş"><div><strong className="mvs-admin-order-no">{textValue(o.orderNumber)}</strong><small>{dateLabel(o.createdAt)}</small></div></td><td data-label="Ödeme"><Badge value={statusKey(o.paymentStatus).toLowerCase()}>{statusText(o.paymentStatus)}</Badge></td><td data-label="Durum"><Badge value={statusKey(o.orderStatus).toLowerCase()}>{statusText(o.orderStatus)}</Badge></td><td data-label="Toplam" className="mvs-admin-nowrap">{money(o.totalAmount)}</td><td data-label="İşlem">{recordId(o.id)?<Link className="mvs-admin-link" to={'/admin/siparisler/'+o.id}>Detay</Link>:'—'}</td></tr>)}</tbody></table>:<Empty>Sunucuda henüz sipariş bulunmuyor.</Empty>}</div></>;
}
