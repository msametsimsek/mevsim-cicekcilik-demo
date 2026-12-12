import { NavLink, Link } from 'react-router-dom';
import { Home, Flower2, ShoppingBag, MessageCircle, BookOpen } from 'lucide-react';
import { useCart } from './cart';
import { AnnouncementBar } from './StoreContent';
import { site } from '../site';
import type { ReactNode } from 'react';

type CartControl = { expanded: boolean; toggle: (trigger: HTMLButtonElement) => void };
export function Header({ cartControl }: { cartControl?: CartControl }) {
  const count = useCart().reduce((n, i) => n + i.qty, 0);
  const nav = [
    { to: '/', name: 'Ana sayfa', Icon: Home, show: true },
    { to: '/cicekler', name: 'Çiçekler', Icon: Flower2, show: true },
    { to: '/blog', name: 'Rehber', Icon: BookOpen, show: true },
    { to: '/sepet', name: 'Sepet', Icon: ShoppingBag, show: site.features.cart },
    { to: '/iletisim', name: 'İletişim', Icon: MessageCircle, show: true },
  ].filter(n => n.show);
  const cartLabel = `Sepet, ${count} ürün`;
  const counter = count > 0 && <span className="nav-count">{count}</span>;
  function cartButton(content: ReactNode, className = '') {
    if (!cartControl) return null;
    return <button key="/sepet" type="button" className={`mini-cart-trigger ${className}`} aria-label={cartLabel} aria-expanded={cartControl.expanded} aria-controls={cartControl.expanded ? 'mini-cart-panel' : undefined} onClick={e => cartControl.toggle(e.currentTarget)}>{content}</button>;
  }
  return <>
    <a href="#icerik" onClick={e => { e.preventDefault(); document.getElementById('icerik')?.focus(); }} className="sr-only focus:not-sr-only">İçeriğe geç</a>
    <AnnouncementBar/>
    <header className="store-header">
      <div className="wrap header-inner">
        <Link to="/" className="brand-lockup"><Flower2 size={26} strokeWidth={1.2}/><span>{site.shortName}<small>{site.subtitle}</small></span></Link>
        <nav className="desktop-nav" aria-label="Ana menü">
          {nav.map(({ to, name, Icon }) => to === '/sepet' && cartControl
            ? cartButton(<><Icon size={18}/> {name}{counter}</>)
            : <NavLink key={to} to={to} end={to === '/'}>{to === '/sepet' && <Icon size={18}/>} {name}{to === '/sepet' && counter}</NavLink>)}
        </nav>
        {site.features.cart && (cartControl
          ? cartButton(<><ShoppingBag size={23}/>{counter}</>, 'mobile-bag')
          : <Link to="/sepet" aria-label={cartLabel} className="mobile-bag"><ShoppingBag size={23}/>{counter}</Link>)}
      </div>
    </header>
    <nav className="mobile-nav" aria-label="Mobil menü">
      {nav.map(({ to, name, Icon }) => {
        const content = <><span className="nav-icon"><Icon size={22} strokeWidth={1.7}/>{to === '/sepet' && counter}</span><span>{name}</span></>;
        return to === '/sepet' && cartControl ? cartButton(content) : <NavLink key={to} to={to} end={to === '/'}>{content}</NavLink>;
      })}
    </nav>
  </>;
}
