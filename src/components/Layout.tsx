import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { Footer } from './Footer';
import { MiniCart, MiniCartPill } from './MiniCart';
import { useCart } from './cart';
import { site } from '../site';
import { useOrderFlow } from './orderFlow';
import './store-live.css';

export function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const items = useCart();
  const order = useOrderFlow();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const enabled = site.features.cart && pathname !== '/sepet' && pathname !== '/siparis-tamamlandi';
  const expanded = enabled && open;
  useEffect(() => { setOpen(false); }, [pathname]);
  function toggle(trigger: HTMLButtonElement) {
    triggerRef.current = trigger;
    setOpen(value => !value);
  }
  function close() {
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  }
  const cartControl = enabled ? { expanded, toggle } : undefined;
  return (
    <div className="flex min-h-screen flex-col">
      <Header cartControl={cartControl}/>
      {pathname !== '/sepet' && pathname !== '/siparis-tamamlandi' && (order.phase === 'sending' || order.phase === 'uncertain' || order.phase === 'review') && <div className="store-order-notice">Sipariş işleminiz devam ediyor. <Link to="/sepet">Siparişinizi kontrol edin</Link></div>}
      {pathname !== '/siparis-tamamlandi' && order.phase === 'complete' && <div className="store-order-notice">Siparişiniz oluşturuldu. <Link to="/siparis-tamamlandi">Havale bilgilerini görüntüle</Link></div>}
      <main id="icerik" tabIndex={-1} className="flex-1">{children}</main>
      <Footer/>
      {enabled && <MiniCartPill items={items} expanded={expanded} onToggle={toggle}/>}
      {expanded && <MiniCart items={items} onClose={close}/>}
    </div>
  );
}
