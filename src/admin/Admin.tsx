import {Link,NavLink,Navigate,Route,Routes,useLocation} from 'react-router-dom';
import {LayoutDashboard,ShoppingBag,Flower2,Layers,Landmark,Truck,Settings,ArrowUpRight,Ellipsis,Megaphone,ChevronRight,LockKeyhole} from 'lucide-react';
import {Orders,OrderDetail} from './Orders';
import {Products,Categories} from './Catalog';
import {DeliverySettings,SettingsPage} from './Settings';
import {ContentPage} from './Content';
import {site} from '../site';
import {ApiDashboard} from './ApiDashboard';
import {LogoutButton,PasswordPage} from '../auth/AuthScreens';
import {useAuth} from '../auth/useAuth';
import {isAdmin, logout} from '../auth/session';
import type {MouseEvent} from 'react';
import './admin.css';
import './live-admin.css';
const nav=[{to:'/admin',name:'Genel bakış',Icon:LayoutDashboard},{to:'/admin/siparisler',name:'Siparişler',Icon:ShoppingBag},{to:'/admin/urunler',name:'Ürünler',Icon:Flower2},{to:'/admin/kategoriler',name:'Kategoriler',Icon:Layers},{to:'/admin/odemeler',name:'Ödemeler',Icon:Landmark},{to:'/admin/teslimat',name:'Teslimat',Icon:Truck},{to:'/admin/icerikler',name:'Duyuru ve kampanyalar',Icon:Megaphone},{to:'/admin/ayarlar',name:'Ayarlar',Icon:Settings}];
const primaryNav=[nav[0],nav[1],nav[2],nav[4]];
const secondaryNav=[nav[3],nav[5],nav[6],nav[7]];
// Explicitly clear and revoke the admin session when leaving for the storefront.
function leaveAdmin(event:MouseEvent<HTMLAnchorElement>){
 if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 event.preventDefault();
 void logout().catch(()=>{});
 window.location.hash='/';
 window.location.reload();
}

function AdminSidebar(){
 const user=useAuth();
 return <aside className="mvs-admin-side"><Link className="mvs-admin-brand" to="/admin"><Flower2 size={27}/><span>{site.shortName}<small>ÇİÇEKÇİLİK · YÖNETİM</small></span></Link><nav aria-label="Yönetim menüsü">{nav.filter(n=>isAdmin(user)||!['/admin/ayarlar','/admin/teslimat'].includes(n.to)).map(({to,name,Icon})=><NavLink key={to} to={to} end={to==='/admin'}><Icon size={18}/>{name}</NavLink>)}<NavLink to="/admin/parola"><LockKeyhole size={18}/>Parola değiştir</NavLink></nav><div className="mvs-admin-side-bottom"><Link to="/" onClick={leaveAdmin}>Mağazayı görüntüle <ArrowUpRight size={15}/></Link><small>megriva. · API entegrasyonu</small></div></aside>;
}

function AdminTabBar(){
 const {pathname}=useLocation();
 const moreActive=pathname==='/admin/diger'||pathname==='/admin/parola'||secondaryNav.some(({to})=>pathname===to||pathname.startsWith(to+'/'));
 return <nav className="mvs-admin-tabbar" aria-label="Mobil yönetim menüsü">
  {primaryNav.map(({to,name,Icon})=><NavLink key={to} to={to} end={to==='/admin'}><Icon size={22} strokeWidth={1.7}/><span>{to==='/admin'?'Özet':name}</span></NavLink>)}
  <Link to="/admin/diger" className={moreActive?'active':undefined} aria-current={moreActive?'page':undefined}><Ellipsis size={22} strokeWidth={1.7}/><span>Diğer</span></Link>
 </nav>;
}

function MorePage(){
 const user=useAuth();
 return <><div className="mvs-admin-head"><div><h1>Diğer</h1><p>Mağaza ve işletme yönetimi</p></div></div>
  <section className="mvs-admin-panel mvs-admin-more-group" aria-label="Mağaza yönetimi"><h2>Mağaza yönetimi</h2>{secondaryNav.slice(0,3).filter(n=>isAdmin(user)||n.to!=='/admin/teslimat').map(({to,name,Icon})=><Link key={to} to={to} className="mvs-admin-more-link"><Icon size={21} strokeWidth={1.7}/><span>{name}</span><ChevronRight size={16}/></Link>)}</section>
  <section className="mvs-admin-panel mvs-admin-more-group" aria-label="İşletme"><h2>İşletme</h2>{isAdmin(user)&&<Link to="/admin/ayarlar" className="mvs-admin-more-link"><Settings size={21} strokeWidth={1.7}/><span>Ayarlar ve banka hesapları</span><ChevronRight size={16}/></Link>}<Link to="/admin/parola" className="mvs-admin-more-link"><LockKeyhole size={21}/><span>Parola değiştir</span><ChevronRight size={16}/></Link><Link to="/" className="mvs-admin-more-link" onClick={leaveAdmin}><Flower2 size={21} strokeWidth={1.7}/><span>Mağazayı görüntüle</span><ArrowUpRight size={16}/></Link></section>
 </>;
}

export default function Admin(){
 const user=useAuth();
 // Defense in depth: the router guard is authoritative; this component also refuses anonymous rendering.
 if(!user)return <Navigate to="/admin/login" replace/>;
 return <div className="mvs-admin-shell"><AdminSidebar/><main className="mvs-admin-main"><header className="mvs-admin-top"><span>İşletme yönetimi</span><span className="auth-user">{user?.name||user?.email} · {isAdmin(user)?'Yönetici':'Personel'}</span><div className="auth-top-actions"><LogoutButton/></div></header><div className="mvs-admin-content"><Routes><Route index element={<ApiDashboard/>}/><Route path="siparisler" element={<Orders/>}/><Route path="siparisler/:id" element={<OrderDetail/>}/><Route path="urunler" element={<Products/>}/><Route path="kategoriler" element={<Categories/>}/><Route path="odemeler" element={<Orders payments/>}/><Route path="odemeler/:id" element={<OrderDetail fromPayments/>}/><Route path="teslimat" element={isAdmin(user)?<DeliverySettings/>:<Navigate to="/admin/diger" replace/>}/><Route path="icerikler" element={<ContentPage/>}/><Route path="ayarlar" element={isAdmin(user)?<SettingsPage/>:<Navigate to="/admin/diger" replace/>}/><Route path="parola" element={<PasswordPage/>}/><Route path="diger" element={<MorePage/>}/><Route path="*" element={<Navigate to="/admin" replace/>}/></Routes></div></main><AdminTabBar/></div>;
}
