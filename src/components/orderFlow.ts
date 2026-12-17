import { useSyncExternalStore } from 'react';
import { ApiError, describeError } from '../api/response';
import { createOrder, type OrderAttempt, type ReceiptOrder, type StoreQuote } from '../api/storeApi';
import type { CreateMevsimOrderCommand } from '../api/generated/models';
import { completeCart, setCartLocked, readCart, subscribeCart } from './cart';

type Pending = { attempt: OrderAttempt; quote: StoreQuote };
type Flow =
  | { phase: 'idle' }
  | ({ phase: 'sending' | 'uncertain'; message: string } & Pending)
  | { phase: 'review'; command: CreateMevsimOrderCommand; quote: StoreQuote; message: string }
  | { phase: 'rejected'; message: string }
  | { phase: 'complete'; receipt: ReceiptOrder };

let state: Flow = { phase: 'idle' };
let lastReceipt: ReceiptOrder | undefined;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
const snapshot = () => state;
export function useOrderFlow() { return useSyncExternalStore(subscribe, snapshot, snapshot); }
export function getReceipt() { return lastReceipt; }
function change(next: Flow) { state = next; listeners.forEach(listener => listener()); }
function warn(e: BeforeUnloadEvent) { e.preventDefault(); e.returnValue = ''; }
function setPending(value: boolean) {
  setCartLocked(value);
  if (value) window.addEventListener('beforeunload', warn);
  else window.removeEventListener('beforeunload', warn);
}
export function clearOrderReview() {
  if (state.phase === 'review' || state.phase === 'rejected' || state.phase === 'complete') change({ phase: 'idle' });
}
export function beginOrder(command: CreateMevsimOrderCommand, quote: StoreQuote) {
  if (state.phase === 'sending' || state.phase === 'uncertain') return;
  if (Date.parse(quote.expiresAt) <= Date.now()) throw new Error('Sipariş özeti süre aşımına uğradı. Güncel özeti yeniden hazırlayın.');
  const key = globalThis.crypto?.randomUUID?.();
  if (!key) throw new Error('Güvenli sipariş için HTTPS bağlantısı gereklidir.');
  const attempt = { command: { ...command, items: command.items?.map(i => ({ ...i })), quoteId: quote.quoteId }, key };
  void send({ attempt, quote }, false);
}
export function retryOrder() {
  if (state.phase !== 'uncertain') return;
  void send({ attempt: state.attempt, quote: state.quote }, true);
}
async function send(pending: Pending, retry: boolean) {
  setPending(true);
  change({ ...pending, phase: 'sending', message: 'Sipariş sunucuda oluşturuluyor…' });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('Timeout', 'TimeoutError')), 20000);
  try {
    const result = await createOrder(pending.attempt, controller.signal);
    if (result.created) {
      if (result.order.totalAmount !== pending.quote.totalAmount) throw new Error('Sipariş tutarı onaylanan özetle eşleşmedi. İşletmeden doğrulayın.');
      lastReceipt = result.order;
      setPending(false);
      completeCart();
      change({ phase: 'complete', receipt: result.order });
    } else {
      setPending(false);
      change({ phase: 'review', command: { ...pending.attempt.command, quoteId: result.quote.quoteId }, quote: result.quote,
        message: result.reason === 'PriceChanged' ? 'Fiyat veya teslimat ücreti değişti. Yeni toplamı kontrol edin ve tekrar onaylayın.' : 'Özet yenilendi. Güncel tutarı kontrol edin ve tekrar onaylayın.' });
    }
  } catch (e) {
    if (!retry && e instanceof ApiError && [400, 422].includes(e.status)) {
      setPending(false);
      change({ phase: 'rejected', message: e.message + ' Bilgilerinizi kontrol edip özeti yeniden hazırlayın.' });
    } else {
      change({ ...pending, phase: 'uncertain', message: describeError(e) + ' Siparişin oluşturulup oluşturulmadığı kesinleşmedi. Yeni sipariş açmayın; aynı isteği yeniden doğrulayın veya işletmeyle iletişime geçin.' });
    }
  } finally { clearTimeout(timer); }
}

// A cart edit invalidates a returned quote, including edits from another storefront route.
let observedCart = readCart();
subscribeCart(() => {
  const current = readCart();
  if (current !== observedCart) { observedCart = current; clearOrderReview(); }
});
