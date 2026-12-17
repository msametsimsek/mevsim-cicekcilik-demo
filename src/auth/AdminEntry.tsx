import { lazy, Suspense, useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { LoginPage, RequireAuth } from './AuthScreens';
import { restoreAdminSession } from './session';
const Admin = lazy(() => import('../admin/Admin'));
export default function AdminEntry() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    void restoreAdminSession().finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);
  if (!ready) return <main className="auth-shell"><p role="status">Oturum doğrulanıyor…</p></main>;
  return <Routes><Route path="login" element={<LoginPage/>}/><Route path="*" element={<RequireAuth><Suspense fallback={<p role="status">Panel yükleniyor…</p>}><Admin/></Suspense></RequireAuth>}/></Routes>;
}
