import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { LoginPage, RequireAuth } from './AuthScreens';
const Admin = lazy(() => import('../admin/Admin'));
export default function AdminEntry() {
  return <Routes><Route path="login" element={<LoginPage/>}/><Route path="*" element={<RequireAuth><Suspense fallback={<p>Panel yükleniyor…</p>}><Admin/></Suspense></RequireAuth>}/></Routes>;
}
