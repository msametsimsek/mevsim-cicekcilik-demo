import { useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Flower2, LockKeyhole, LogOut } from 'lucide-react';
import { site } from '../site';
import { describeError } from '../api/response';
import { changePassword, getNotice, subscribe, login, logout } from './session';
import { useAuth } from './useAuth';
import './auth.css';

function PasswordField({ label, value, onChange, autoComplete, disabled }: { label: string; value: string; onChange: (value: string) => void; autoComplete: string; disabled: boolean }) {
  const [visible, setVisible] = useState(false);
  return <label className="auth-field"><span>{label}</span><span className="auth-password"><input type={visible ? 'text' : 'password'} required value={value} onChange={e => onChange(e.target.value)} autoComplete={autoComplete} disabled={disabled}/><button type="button" aria-label={visible ? 'Parolayı gizle' : 'Parolayı göster'} aria-pressed={visible} onClick={() => setVisible(v => !v)} disabled={disabled}>{visible ? <EyeOff size={19}/> : <Eye size={19}/>}</button></span></label>;
}

export function LoginPage() {
  const user = useAuth();
  const location = useLocation();
  const notice = useSyncExternalStore(subscribe, getNotice, getNotice);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const candidate: unknown = location.state?.returnTo;
  const target = typeof candidate === 'string' && candidate.startsWith('/admin/') && !candidate.startsWith('/admin/login') && candidate !== '/admin/parola' ? candidate : '/admin';
  if (user) return <Navigate to={target} replace/>;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending.current || !email.trim() || !password) return;
    pending.current = true; setBusy(true); setError('');
    try { await login({ email: email.trim(), password }); }
    catch (err) { setError(describeError(err)); }
    finally { pending.current = false; setPassword(''); setBusy(false); }
  }
  return <main className="auth-shell"><div className="auth-card"><Link className="auth-back" to="/"><ArrowLeft size={16}/> Mağazaya dön</Link><div className="auth-brand"><Flower2 size={32} strokeWidth={1.3}/><span>{site.shortName}<small>{site.subtitle}</small></span></div><div className="auth-heading"><p>İŞLETME YÖNETİMİ</p><h1>Yönetici girişi</h1><span>Yetkili hesabınızla devam edin.</span></div>{notice && <p className="auth-notice" role="status">{notice}</p>}{error && <p className="auth-error" role="alert">{error}</p>}<form className="auth-form" onSubmit={submit}><label className="auth-field"><span>E-posta</span><input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} disabled={busy} placeholder="E-posta adresiniz"/></label><PasswordField label="Parola" value={password} onChange={setPassword} autoComplete="current-password" disabled={busy}/><button className="auth-submit" type="submit" disabled={busy || !email.trim() || !password}>{busy ? 'Giriş yapılıyor…' : 'Giriş yap'}</button></form><p className="auth-foot"><LockKeyhole size={14}/> Oturumunuz bu sekmede yenileme sırasında korunur.</p><p className="auth-signature">megriva.</p></div></main>;
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const user = useAuth();
  const { pathname, search } = useLocation();
  return user ? <>{children}</> : <Navigate to="/admin/login" replace state={{ returnTo: pathname + search }}/>;
}

export function LogoutButton() {
  const [busy, setBusy] = useState(false);
  async function exit() {
    if (busy) return;
    setBusy(true);
    try { await logout(); }
    catch { /* Session manager exposes the server-revoke warning on the login screen. */ }
    finally { setBusy(false); }
  }
  return <button className="auth-logout" type="button" onClick={exit} disabled={busy}><LogOut size={17}/><span>{busy ? 'Çıkılıyor…' : 'Çıkış yap'}</span></button>;
}

export function PasswordPage() {
  const [oldPassword, setOld] = useState('');
  const [newPassword, setNew] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setError('');
    if (newPassword !== confirm) { setError('Yeni parolalar eşleşmiyor.'); return; }
    if (newPassword === oldPassword) { setError('Yeni parola mevcut paroladan farklı olmalı.'); return; }
    setBusy(true);
    try { await changePassword({ currentPassword: oldPassword, newPassword }); }
    catch (err) { setError(describeError(err)); }
    finally { setOld(''); setNew(''); setConfirm(''); setBusy(false); }
  }
  return <><div className="mvs-admin-head"><div><h1>Parola değiştir</h1><p>İlk giriş parolanızı değiştirin. İşlemden sonra yeniden giriş yapmanız gerekir.</p></div></div><section className="mvs-admin-panel auth-settings"><form className="auth-form" onSubmit={submit}>{error && <p className="auth-error" role="alert">{error}</p>}<PasswordField label="Mevcut parola" value={oldPassword} onChange={setOld} autoComplete="current-password" disabled={busy}/><PasswordField label="Yeni parola" value={newPassword} onChange={setNew} autoComplete="new-password" disabled={busy}/><PasswordField label="Yeni parola (tekrar)" value={confirm} onChange={setConfirm} autoComplete="new-password" disabled={busy}/><button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Kaydediliyor…' : 'Parolayı değiştir'}</button></form></section></>;
}
