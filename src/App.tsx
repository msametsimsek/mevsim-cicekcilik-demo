import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect } from 'react';
import { Layout } from './components/Layout';
import { leaveAdminArea } from './auth/session';
import { CookieConsentProvider } from './privacy/CookieConsent';
import { KvkkPage, CookiePolicyPage } from './privacy/PrivacyPages';
import { SeoHead } from './seo/SeoHead';
import { HomePage } from './pages/HomePage';
import { ShopPage } from './pages/ShopPage';
import { CartPage } from './pages/CartPage';
import { ContactPage } from './pages/ContactPage';
import { ReceiptPage } from './components/CartCheckout';
import { LegalPage } from './pages/LegalPage';
import { ProductPage } from './pages/ProductPage';
import { BlogPage, BlogArticlePage } from './blog/Blog';
const Auth=lazy(()=>import('./auth/AdminEntry'));
function Store(){return <CookieConsentProvider><Layout><Routes><Route path="/" element={<HomePage/>}/><Route path="/cicekler" element={<ShopPage/>}/><Route path="/cicekler/:id" element={<ProductPage/>}/><Route path="/sepet" element={<CartPage/>}/><Route path="/siparis-tamamlandi" element={<ReceiptPage/>}/><Route path="/blog" element={<BlogPage/>}/><Route path="/blog/:slug" element={<BlogArticlePage/>}/><Route path="/iletisim" element={<ContactPage/>}/><Route path="/bilgilendirme" element={<LegalPage/>}/><Route path="/kvkk" element={<KvkkPage/>}/><Route path="/cerez-politikasi" element={<CookiePolicyPage/>}/><Route path="*" element={<section className="wrap page-intro"><h1>Sayfa bulunamadı</h1><a href="/">Ana sayfaya dön</a></section>}/></Routes></Layout></CookieConsentProvider>}
function Pages(){const {pathname,search}=useLocation();useEffect(()=>{window.scrollTo(0,0);if(pathname!=='/admin'&&!pathname.startsWith('/admin/'))leaveAdminArea();},[pathname,search]);return <Routes><Route path="/admin/*" element={<Suspense fallback={<p>Panel yükleniyor…</p>}><Auth/></Suspense>}/><Route path="/*" element={<Store/>}/></Routes>}
export function App(){return <BrowserRouter><SeoHead/><Pages/></BrowserRouter>}
