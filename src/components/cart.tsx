import { useSyncExternalStore } from 'react';
import type { StoreProduct, StoreVariant } from '../api/storeApi';
export type CartItem = {
  id: string; productId: number; variantId: number; name: string; detail: string;
  price: number; qty: number; note: string; imageUrl?: string | null;
};
const lira = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', minimumFractionDigits: 2 });
const whole = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 });
export const format = (cents: number) => cents % 100 ? lira.format(cents / 100) : whole.format(cents / 100);
let memory: CartItem[] = [];
let locked = false;
const listeners = new Set<() => void>();
export const subscribeCart = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const notify = () => listeners.forEach(listener => listener());
export function readCart() { return memory; }
export function useCart() { return useSyncExternalStore(subscribeCart, readCart, readCart); }
export function useCartLocked() { return useSyncExternalStore(subscribeCart, () => locked, () => locked); }
export function setCartLocked(value: boolean) { locked = value; notify(); }
export function writeCart(items: CartItem[]) {
  if (locked) return;
  memory = items.map(i => ({ ...i }));
  notify();
}
export function completeCart() { locked = false; writeCart([]); }
export function addToCart(product: StoreProduct, variant: StoreVariant, note = '') {
  if (locked) throw new Error('Bekleyen siparişinizin sonucunu önce sepet ekranında doğrulayın.');
  if (!product.variants.some(v => v.id === variant.id)) throw new Error('Varyant artık satışta değil.');
  note = note.trim();
  const id = JSON.stringify([product.id, variant.id, note]);
  const existing = memory.find(i => i.id === id);
  if (existing && existing.qty >= 20) throw new Error('Bir ürün seçeneğinden en fazla 20 adet ekleyebilirsiniz.');
  if (!existing && memory.length >= 20) throw new Error('Sepette en fazla 20 farklı kalem olabilir.');
  const item = { id, productId: product.id, variantId: variant.id, name: product.name,
    detail: variant.name, price: variant.price, note, imageUrl: product.imageUrl, qty: existing ? existing.qty + 1 : 1 };
  writeCart(existing ? memory.map(i => i.id === id ? item : i) : [...memory, item]);
}
