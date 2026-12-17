import { lazy, Suspense, useLayoutEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import { LoginPage, RequireAuth } from './AuthScreens';
import { logout } from './session';
const Admin = lazy(() => import('../admin/Admin'));

// Session is kept only in memory while the admin area is open.
// Leaving for the storefront, or restoring a page from the browser back/forward cache,
// must not silently reopen the management panel.
function closeAdminSession() {
  void logout().catch(() => { /* Local session was already invalidated synchronously. */ });
}
export default function AdminEntry() {
  useLayoutEffect(() => {
    const onPageHide = () => closeAdminSession();
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) closeAdminSession(); };
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      closeAdminSession();
    };
  }, []);
  return <Routes><Route path="login" element={<LoginPage/>}/><Route path="*" element={<RequireAuth><Suspense fallback={<p>Panel yükleniyor…</p>}><Admin/></Suspense></RequireAuth>}/></Routes>;
}
