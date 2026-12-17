import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Cookie, Settings2, X } from 'lucide-react';
import { CONSENT_DAYS, CONSENT_KEY, CONSENT_TTL, makePreference, parsePreference, readPreference, writePreference, type CookiePreference } from './consentStorage';
import { privacyConfig } from './config';
import './privacy.css';

type ConsentContext = { preference: CookiePreference | null; mapAllowed: boolean; openPreferences: () => void; };
const Context = createContext<ConsentContext | null>(null);
export function useCookieConsent() {
  const value = useContext(Context);
  if (!value) throw new Error('Çerez tercih alanı eksik.');
  return value;
}
export function CookieConsentProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState<CookiePreference | null>(readPreference);
  const [open, setOpen] = useState(false);
  const [mapChoice, setMapChoice] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const mapAllowed = privacyConfig.mapEnabled && preference?.externalMap === true;
  const mapAvailable = privacyConfig.mapEnabled;
  function openPreferences() {
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setMapChoice(mapAllowed);
    setOpen(true);
  }
  function closePreferences() {
    setOpen(false);
    dialog.current?.close();
    trigger.current?.focus({ preventScroll: true });
  }
  function save(value: boolean) {
    const next = makePreference(mapAvailable && value);
    writePreference(next);
    setPreference(next);
    closePreferences();
  }
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === CONSENT_KEY || e.key === null) setPreference(parsePreference(e.newValue));
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);
  useEffect(() => {
    if (!preference) return;
    const remaining = CONSENT_TTL - (Date.now() - preference.decidedAt);
    // Browser max timeout is below 180 days; use bounded daily checks and recheck on focus.
    const expire = () => { if (Date.now() - preference.decidedAt >= CONSENT_TTL) { setPreference(null); readPreference(); } };
    const timer = window.setInterval(expire, Math.min(Math.max(remaining, 100), 86400000));
    window.addEventListener('focus', expire);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', expire); };
  }, [preference]);
  useEffect(() => {
    const el = dialog.current;
    if (open && el && !el.open) el.showModal();
    return () => { if (el?.open) el.close(); };
  }, [open]);
  return <Context.Provider value={{ preference, mapAllowed, openPreferences }}>
    {children}
    {!preference && <aside className="cookie-banner" aria-labelledby="cookie-banner-title">
      <div className="cookie-banner-copy"><Cookie size={23} aria-hidden="true"/><div><h2 id="cookie-banner-title">Çerez tercihleriniz</h2><p>{mapAvailable ? 'Siteyi kullanmak için isteğe bağlı içeriklere izin vermeniz gerekmez. Google Haritalar içeriğini etkinleştirmeyi seçebilirsiniz.' : 'Şu anda isteğe bağlı harici içerik etkin değil. Tercihinizi hatırlamak için gerekli kayıt kullanılır.'} <Link to="/cerez-politikasi">Çerez politikası</Link></p></div></div>
      <div className="cookie-actions">{mapAvailable && <button type="button" onClick={() => save(true)}>Tümünü kabul et</button>}<button type="button" onClick={() => save(false)}>{mapAvailable?'Tümünü reddet':'Yalnızca gerekli'}</button><button type="button" onClick={openPreferences}><Settings2 size={15}/>Tercihler</button></div>
    </aside>}
    {open && <dialog ref={dialog} className="cookie-dialog" aria-labelledby="cookie-dialog-title" onCancel={e => { e.preventDefault(); closePreferences(); }} onClick={e => { if (e.target === e.currentTarget) closePreferences(); }}>
      <div className="cookie-dialog-body">
        <div className="cookie-dialog-heading"><h2 id="cookie-dialog-title">Çerez tercihleri</h2><button type="button" aria-label="Tercihleri kapat" onClick={closePreferences}><X size={22}/></button></div>
        <p>İsteğe bağlı içerikleri seçebilirsiniz. Tercihinizi {CONSENT_DAYS} gün boyunca hatırlarız; alt bölümden her zaman değiştirebilirsiniz.</p>
        <section className="cookie-category"><div><h3>Gerekli kayıtlar</h3><p>Çerez tercihinin saklanması ve yönetici oturumu gibi işlevler.</p></div><span>Her zaman etkin</span></section>
        {mapAvailable && <label className="cookie-category"><div><h3>Harici harita içeriği</h3><p>Google Haritalar iframe'i yüklenir. Google IP adresi ve cihaz bilgisi alabilir, kendi çerezlerini kullanabilir.</p></div><input type="checkbox" checked={mapChoice} onChange={e => setMapChoice(e.target.checked)} aria-label="Harici harita içeriğine izin ver"/></label>}
        {!mapAvailable && <p>Harici harita içeriği şu anda etkin değildir.</p>}
        <p>Bu sürümde analiz ve reklam izleyicisi bulunmaz. <Link to="/cerez-politikasi" onClick={closePreferences}>Ayrıntılı politika</Link></p>
        <div className="cookie-actions cookie-dialog-actions">{mapAvailable && <button type="button" onClick={() => save(true)}>Tümünü kabul et</button>}<button type="button" onClick={() => save(false)}>{mapAvailable?'Tümünü reddet':'Yalnızca gerekli'}</button><button type="button" onClick={() => save(mapChoice)}>Tercihleri kaydet</button></div>
      </div>
    </dialog>}
  </Context.Provider>;
}
