import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Flower2, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { format, readCart, writeCart, type CartItem } from './cart';
import { useDemo } from '../demo/store';
import { asset } from '../site';

type PillProps = { items: CartItem[]; expanded: boolean; onToggle: (trigger: HTMLButtonElement) => void };
export function MiniCartPill({ items, expanded, onToggle }: PillProps) {
  const count = items.reduce((sum, item) => sum + item.qty, 0);
  if (!count && !expanded) return null;
  return <button type="button" className="cart-pill mini-cart-trigger" aria-label={`Sepet, ${count} ürün`} aria-expanded={expanded} aria-controls={expanded ? 'mini-cart-panel' : undefined} onClick={event => onToggle(event.currentTarget)}>
    {expanded ? <X size={20} aria-hidden="true"/> : <ShoppingBag size={20} aria-hidden="true"/>}
    Sepet <span className="cart-pill__count">{count}</span>
  </button>;
}

function updateQuantity(id: string, delta: number) {
  const items = readCart();
  writeCart(items.map(item => item.id === id ? { ...item, qty: Math.min(20, Math.max(1, item.qty + delta)) } : item));
}
function removeItem(id: string) {
  writeCart(readCart().filter(item => item.id !== id));
}

export function MiniCart({ items, onClose }: { items: CartItem[]; onClose: () => void }) {
  const { products } = useDemo();
  const closeRef = useRef<HTMLButtonElement>(null);
  const count = items.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = items.reduce((sum, item) => sum + item.qty * item.price, 0);
  useEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return <section id="mini-cart-panel" className="mini-cart" role="dialog" aria-modal="false" aria-labelledby="mini-cart-title">
    <div className="mini-cart__head">
      <div><h2 id="mini-cart-title">Sepetim</h2><p aria-live="polite">{count} ürün</p></div>
      <button ref={closeRef} type="button" className="mini-cart__icon-button" aria-label="Sepeti kapat" onClick={onClose}><X size={21}/></button>
    </div>
    {items.length ? <ul className="mini-cart__items">
      {items.map(item => {
        const product = products.find(p => p.key === item.productKey);
        const available = product?.active && item.sizeIndex !== undefined && product.prices[item.sizeIndex] === item.price;
        return <li key={item.id} className="mini-cart__item">
          <div className="mini-cart__thumb">{product?.photo ? <img src={asset(product.photo)} alt="" loading="lazy"/> : <Flower2 size={24} aria-hidden="true"/>}</div>
          <div className="mini-cart__info">
            <div className="mini-cart__line"><strong>{item.name}</strong><span>{format(item.price * item.qty)}</span></div>
            <p className="mini-cart__detail">{item.detail}</p>
            {!available && <p className="mini-cart__notice">Ürün veya fiyat değişti. Sepet sayfasında kontrol et.</p>}
            <div className="mini-cart__actions">
              <div className="mini-cart__stepper">
                <button type="button" aria-label={`${item.name} adet azalt`} disabled={item.qty <= 1} onClick={() => updateQuantity(item.id, -1)}><Minus size={14}/></button>
                <span aria-label="Adet">{item.qty}</span>
                <button type="button" aria-label={`${item.name} adet artır`} disabled={item.qty >= 20} onClick={() => updateQuantity(item.id, 1)}><Plus size={14}/></button>
              </div>
              <button type="button" className="mini-cart__remove" aria-label={`${item.name} sepetten kaldır`} onClick={() => removeItem(item.id)}><Trash2 size={16}/></button>
            </div>
          </div>
        </li>;
      })}
    </ul> : <div className="mini-cart__empty"><ShoppingBag size={30} strokeWidth={1.4}/><strong>Sepetin henüz boş</strong><p>Beğendiğin çiçekleri sepetine ekleyebilirsin.</p></div>}
    <div className="mini-cart__foot">
      <div className="mini-cart__total"><span>Ara toplam</span><strong aria-live="polite">{format(subtotal)}</strong></div>
      <p>Teslimat ücreti sipariş adımında hesaplanır.</p>
      {items.length > 0 && <Link className="btn btn-brand mini-cart__checkout" to="/sepet">Sepete git ve siparişi tamamla <ArrowRight size={17}/></Link>}
      <button type="button" className="mini-cart__continue" onClick={onClose}>Alışverişe devam et</button>
    </div>
  </section>;
}
