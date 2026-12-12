import {Link,NavLink,Navigate,Route,Routes,useLocation} from 'react-router-dom';
import {LayoutDashboard,ShoppingBag,Flower2,Layers,Landmark,Truck,Settings,ArrowUpRight,Ellipsis,Megaphone,ChevronRight} from 'lucide-react';
import {Dashboard,Orders,OrderDetail} from './Orders';
import {Products,Categories} from './Catalog';
import {DeliverySettings,SettingsPage} from './Settings';
import {ContentPage} from './Content';
import {site} from '../site';
import './admin.css';
const nav=[{to:'/admin',name:'Genel bakış',Icon:LayoutDashboard},{to:'/admin/siparisler',name:'Siparişler',Icon:ShoppingBag},{to:'/admin/urunler',name:'Ürünler',Icon:Flower2},{to:'/admin/kategoriler',name:'Kategoriler',Icon:Layers},{to:'/admin/odemeler',name:'Ödemeler',Icon:Landmark},{to:'/admin/teslimat',name:'Teslimat',Icon:Truck},{to:'/admin/icerikler',name:'Duyuru ve kampanyalar',Icon:Megaphone},{to:'/admin/ayarlar',name:'Ayarlar',Icon:Settings}];
const primaryNav=[nav[0],nav[1],nav[2],nav[4]];
const secondaryNav=[nav[3],nav[5],nav[6],nav[7]];

function AdminSidebar(){
 return <aside className="ad-side"><Link className="ad-brand" to="/admin"><Flower2 size={27}/><span>{site.shortName}<small>ÇİÇEKÇİLİK · YÖNETİM</small></span></Link><nav aria-label="Yönetim menüsü">{nav.map(({to,name,Icon})=><NavLink key={to} to={to} end={to==='/admin'}><Icon size={18}/>{name}</NavLink>)}</nav><div className="ad-side-bottom"><Link to="/">Mağazayı görüntüle <ArrowUpRight size={15}/></Link><small>megriva. · Demo v2.1</small></div></aside>;
}

function AdminTabBar(){
 const {pathname}=useLocation();
 const moreActive=pathname==='/admin/diger'||secondaryNav.some(({to})=>pathname===to||pathname.startsWith(to+'/'));
 return <nav className="ad-tabbar" aria-label="Mobil yönetim menüsü">
  {primaryNav.map(({to,name,Icon})=><NavLink key={to} to={to} end={to==='/admin'}><Icon size={22} strokeWidth={1.7}/><span>{to==='/admin'?'Özet':name}</span></NavLink>)}
  <Link to="/admin/diger" className={moreActive?'active':undefined} aria-current={moreActive?'page':undefined}><Ellipsis size={22} strokeWidth={1.7}/><span>Diğer</span></Link>
 </nav>;
}

function MorePage(){
 return <><div className="ad-head"><div><h1>Diğer</h1><p>Mağaza ve işletme yönetimi</p></div></div>
  <section className="ad-panel ad-more-group" aria-label="Mağaza yönetimi"><h2>Mağaza yönetimi</h2>{secondaryNav.slice(0,3).map(({to,name,Icon})=><Link key={to} to={to} className="ad-more-link"><Icon size={21} strokeWidth={1.7}/><span>{name}</span><ChevronRight size={16}/></Link>)}</section>
  <section className="ad-panel ad-more-group" aria-label="İşletme"><h2>İşletme</h2><Link to="/admin/ayarlar" className="ad-more-link"><Settings size={21} strokeWidth={1.7}/><span>Ayarlar ve banka hesapları</span><ChevronRight size={16}/></Link><Link to="/" className="ad-more-link"><Flower2 size={21} strokeWidth={1.7}/><span>Mağazayı görüntüle</span><ArrowUpRight size={16}/></Link></section>
 </>;
}

export default function Admin(){
 return <div className="ad-shell"><AdminSidebar/><main className="ad-main"><header className="ad-top"><span>İşletme yönetimi</span><span className="ad-demo-tag">DEMO · Yetkilendirme yok</span></header><div className="ad-content"><div className="ad-banner">Yerel prototip. Veriler yalnızca bu tarayıcıda saklanır; gerçek sipariş, ödeme veya müşteri bilgisi kullanmayın.</div><Routes><Route index element={<Dashboard/>}/><Route path="siparisler" element={<Orders/>}/><Route path="siparisler/:id" element={<OrderDetail/>}/><Route path="urunler" element={<Products/>}/><Route path="kategoriler" element={<Categories/>}/><Route path="odemeler" element={<Orders payments/>}/><Route path="teslimat" element={<DeliverySettings/>}/><Route path="icerikler" element={<ContentPage/>}/><Route path="ayarlar" element={<SettingsPage/>}/><Route path="diger" element={<MorePage/>}/><Route path="*" element={<Navigate to="/admin" replace/>}/></Routes></div></main><AdminTabBar/></div>;
}
