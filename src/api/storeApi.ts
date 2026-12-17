import {
  productGetList, productGetById, productGetBySlug, productGetFeatured, categoryGetList,
  announcementGetList, campaignGetList, deliverySettingGet, deliveryZoneGetList, deliverySlotGetList,
  bankAccountGetList, orderQuote, orderAdd,
} from './generated/mevsim';
import type {
  ProductDto, ProductVariantDto, CategoryDto, ProductGetListParams, CampaignDto,
  MevsimCampaignPlacement, DeliverySlotGetListParams, DeliverySettingsDto,
  DeliveryZoneDto, PublicBankAccountDto, PublicDeliverySlotDto, OrderQuoteDto, OrderQuoteItemDto,
  QuoteMevsimOrderCommand, CreateMevsimOrderCommand, OrderDto, BankAccountSnapshotDto,
} from './generated/models';
import { unwrap, ApiError } from './response';

export const validId = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= 2147483647;
export const money = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const nonempty = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
function invalid(reason: string): never { throw new Error('Sunucu yanıtı doğrulanamadı: ' + reason); }
function named<T extends { id?: number; name?: string }>(value: T): T & { id: number; name: string } {
  if (!value || !validId(value.id) || !nonempty(value.name)) invalid('kayıt');
  return value as T & { id: number; name: string };
}
function list<T>(value: T[]): T[] {
  if (!Array.isArray(value)) invalid('liste');
  return value;
}
export function publicOptions(signal?: AbortSignal): RequestInit {
  return { signal, cache: 'no-store', credentials: 'omit', headers: { Accept: 'application/json' } };
}
export function safeImage(url?: string | null): string | undefined {
  if (!url) return;
  try {
    const parsed = new URL(url);
    if (['https:', 'http:'].includes(parsed.protocol) && !parsed.username && !parsed.password) return parsed.href;
  } catch { /* no valid image */ }
}
export type StoreVariant = ProductVariantDto & { id: number; name: string; price: number };
export type StoreProduct = Omit<ProductDto, 'variants'> & { id: number; name: string; variants: StoreVariant[] };
export type StoreCategory = CategoryDto & { id: number; name: string; slug: string };
function normalizeProduct(p: ProductDto): StoreProduct {
  const product = named(p);
  const variants = list(p.variants ?? []).filter(v => v.isActive !== false).map(v => {
    const variant = named(v);
    if (!money(v.price)) invalid('varyant fiyatı');
    return { ...variant, price: v.price };
  });
  return { ...product, variants };
}
export function productPath(p: StoreProduct) { return '/cicekler/' + encodeURIComponent(p.slug || String(p.id)); }
export function productMin(p: StoreProduct) {
  return p.variants.length ? Math.min(...p.variants.map(v => v.price)) : undefined;
}
export async function categories(signal?: AbortSignal): Promise<StoreCategory[]> {
  return list(unwrap(await categoryGetList(publicOptions(signal)))).filter(c => c.isActive !== false).map(c => { const category = named(c); if (!nonempty(c.slug)) invalid('kategori adresi'); return { ...category, slug: c.slug }; });
}
export async function products(params: ProductGetListParams, signal?: AbortSignal) {
  const result = unwrap(await productGetList(params, publicOptions(signal)));
  if (!result || !Number.isInteger(result.index) || !Number.isInteger(result.count) || typeof result.hasPrevious !== 'boolean' || typeof result.hasNext !== 'boolean') invalid('sayfalama');
  return { ...result, items: list(result.items ?? []).filter(p => p.isActive !== false).map(normalizeProduct) };
}
export async function featured(signal?: AbortSignal) {
  return list(unwrap(await productGetFeatured({ Limit: 4 }, publicOptions(signal)))).filter(p => p.isActive !== false).map(normalizeProduct);
}
export async function product(key: string, signal?: AbortSignal) {
  const result = unwrap(await (/^\d+$/.test(key) && validId(Number(key)) ? productGetById(Number(key), publicOptions(signal)) : productGetBySlug(key, publicOptions(signal))));
  if (result.isActive === false) throw new ApiError(404, 'Ürün bulunamadı.');
  return normalizeProduct(result);
}
export async function announcements(signal?: AbortSignal) {
  return list(unwrap(await announcementGetList(publicOptions(signal)))).filter(a => a.isActive !== false && validId(a.id) && nonempty(a.text));
}
export async function campaigns(Placement: MevsimCampaignPlacement, signal?: AbortSignal): Promise<CampaignDto[]> {
  return list(unwrap(await campaignGetList({ Placement }, publicOptions(signal)))).filter(c => c.isActive !== false && c.placement === Placement && validId(c.id) && nonempty(c.title));
}
export type StoreZone = DeliveryZoneDto & { id: number; name: string; deliveryFee: number };
export type StoreBank = PublicBankAccountDto & { id: number; bankName: string; accountName: string };
export type StoreSlot = PublicDeliverySlotDto & { id: number; startTime: string; endTime: string };
export type StoreSettings = DeliverySettingsDto & { deliveryEnabled: boolean; pickupEnabled: boolean; maxDaysAhead: number; minLeadMinutes: number };
export async function deliverySettings(signal?: AbortSignal): Promise<StoreSettings> {
  const s = unwrap(await deliverySettingGet(publicOptions(signal)));
  if (!s || typeof s.deliveryEnabled !== 'boolean' || typeof s.pickupEnabled !== 'boolean' || !money(s.maxDaysAhead) || !money(s.minLeadMinutes)) invalid('teslimat ayarları');
  return s as StoreSettings;
}
export async function zones(signal?: AbortSignal): Promise<StoreZone[]> {
  return list(unwrap(await deliveryZoneGetList(publicOptions(signal)))).filter(z => z.isActive !== false).map(z => {
    const zone = named(z);
    if (!money(z.deliveryFee)) invalid('bölge ücreti');
    return { ...zone, deliveryFee: z.deliveryFee };
  });
}
export async function banks(signal?: AbortSignal): Promise<StoreBank[]> {
  return list(unwrap(await bankAccountGetList(publicOptions(signal)))).map(b => {
    if (!validId(b.id) || !nonempty(b.bankName) || !nonempty(b.accountName)) invalid('banka hesabı');
    // The IBAN shown to the customer must come only from an accepted order snapshot.
    return { id: b.id, bankName: b.bankName, accountName: b.accountName, sortOrder: b.sortOrder };
  });
}
export async function slots(params: DeliverySlotGetListParams, signal?: AbortSignal): Promise<StoreSlot[]> {
  return list(unwrap(await deliverySlotGetList(params, publicOptions(signal)))).filter(s => s.isAvailable === true).map(s => {
    if (!validId(s.id) || !nonempty(s.startTime) || !nonempty(s.endTime)) invalid('saat aralığı');
    return { ...s, id: s.id, startTime: s.startTime, endTime: s.endTime };
  });
}
type QuoteLine = OrderQuoteItemDto & { productId: number; variantId: number; productName: string; variantName: string; quantity: number; unitPrice: number; totalPrice: number };
export type StoreQuote = Omit<OrderQuoteDto, 'items'> & { quoteId: string; expiresAt: string; items: QuoteLine[]; subtotal: number; deliveryFee: number; totalAmount: number };
const lineKey = (item: { productId?: number; variantId?: number; quantity?: number; cardMessage?: string | null }) =>
  JSON.stringify([item.productId, item.variantId, item.quantity, item.cardMessage ?? '']);
export function validateQuote(q: OrderQuoteDto | undefined, command: QuoteMevsimOrderCommand): StoreQuote {
  if (!q || !nonempty(q.quoteId) || !nonempty(q.expiresAt) || !Number.isFinite(Date.parse(q.expiresAt)) ||
      q.currency !== 'TRY' || !money(q.subtotal) || !money(q.deliveryFee) || !money(q.totalAmount) ||
      q.subtotal + q.deliveryFee !== q.totalAmount || !Array.isArray(q.items) ||
      q.items.length !== command.items?.length ||
      JSON.stringify(q.items.map(lineKey).sort()) !== JSON.stringify(command.items.map(lineKey).sort())) invalid('sipariş özeti');
  for (const i of q.items) {
    if (!validId(i.productId) || !validId(i.variantId) || !nonempty(i.productName) || !nonempty(i.variantName) ||
        !validId(i.quantity) || !money(i.unitPrice) || !money(i.totalPrice) || i.unitPrice * i.quantity !== i.totalPrice) invalid('sipariş kalemi');
  }
  if (q.items.reduce((sum, i) => sum + i.totalPrice!, 0) !== q.subtotal) invalid('sipariş toplamı');
  return q as StoreQuote;
}
export async function quote(command: QuoteMevsimOrderCommand, signal?: AbortSignal) {
  return validateQuote(unwrap(await orderQuote(command, publicOptions(signal))), command);
}
export type ReceiptOrder = OrderDto & { orderNumber: string; totalAmount: number; bankAccountSnapshot: BankAccountSnapshotDto & { bankName: string; accountName: string; iban: string } };
export function validateReceipt(o: OrderDto | undefined, command: CreateMevsimOrderCommand): ReceiptOrder {
  const b = o?.bankAccountSnapshot;
  if (!o || !validId(o.id) || !nonempty(o.orderNumber) || o.currency !== 'TRY' || !money(o.totalAmount) ||
      !b || b.bankAccountId !== command.bankAccountId || !nonempty(b.bankName) || !nonempty(b.accountName) || !nonempty(b.iban)) invalid('oluşturulan sipariş; işletmeden doğrulayın');
  return o as ReceiptOrder;
}
export type OrderAttempt = { command: CreateMevsimOrderCommand; key: string };
export async function createOrder(attempt: OrderAttempt, signal?: AbortSignal) {
  const response = await orderAdd(attempt.command, {
    ...publicOptions(signal), headers: { Accept: 'application/json', 'Idempotency-Key': attempt.key },
  });
  const result = unwrap(response);
  // Swagger declares 200; the handoff also describes 201. Both require explicit creation + a valid snapshot.
  if ([200, 201].includes(Number(response.status)) && result?.isCreated === true && result.reason === 'Created')
    return { created: true as const, order: validateReceipt(result.order, attempt.command) };
  if (response.status === 200 && result?.isCreated === false && ['PriceChanged', 'QuoteExpired', 'QuoteRequired'].includes(result.reason ?? ''))
    return { created: false as const, reason: result.reason, quote: validateQuote(result.quote, attempt.command) };
  invalid('sipariş sonucu; yeni sipariş göndermeden işletmeden doğrulayın');
}
