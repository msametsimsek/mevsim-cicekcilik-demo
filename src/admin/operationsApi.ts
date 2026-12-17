import {
  adminOrderGetList, adminOrderGetById, adminOrderChangeStatus,
  adminPaymentGetList, adminPaymentConfirm, adminPaymentReject, adminPaymentRefund,
  adminBankAccountGetList, adminBankAccountGetById, adminBankAccountAdd, adminBankAccountUpdate, adminBankAccountDelete,
  adminDeliveryZoneGetList, adminDeliveryZoneGetById, adminDeliveryZoneAdd, adminDeliveryZoneUpdate, adminDeliveryZoneDelete,
  adminDeliverySlotGetList, adminDeliverySlotGetById, adminDeliverySlotAdd, adminDeliverySlotUpdate, adminDeliverySlotDelete,
  adminDeliverySettingGet, adminDeliverySettingUpdate,
  adminAnnouncementGetList, adminAnnouncementGetById, adminAnnouncementAdd, adminAnnouncementUpdate, adminAnnouncementDelete,
  adminCampaignGetList, adminCampaignGetById, adminCampaignAdd, adminCampaignUpdate, adminCampaignDelete,
} from '../api/generated/mevsim';
import type {
  AdminOrderDto, OrderListItemDto, PaymentDto, AdminOrderGetListParams, AdminPaymentGetListParams,
  ChangeStatusMevsimOrderCommand, ConfirmMevsimPaymentCommand, RejectMevsimPaymentCommand, RefundMevsimPaymentCommand,
  BankAccountDto, CreateMevsimBankAccountCommand, DeliveryZoneDto, CreateMevsimDeliveryZoneCommand,
  DeliverySlotDto, CreateMevsimDeliverySlotCommand, DeliverySettingsDto, UpdateMevsimDeliverySettingCommand,
  AnnouncementDto, CreateMevsimAnnouncementCommand, CampaignDto, CreateMevsimCampaignCommand,
} from '../api/generated/models';
import { MevsimOrderStatus } from '../api/generated/models/mevsimOrderStatus';
import { authorized } from '../auth/session';
import { recordId, UnconfirmedMutation, priceToCents } from './catalogApi';

type Response<T> = { data: T; status: number };
type Identified = { id?: number };
export type RecordDto<T> = T & { id: number };
export type Page<T> = { items: RecordDto<T>[]; index: number; count?: number; hasPrevious: boolean; hasNext: boolean };
function identified<T extends Identified>(value: T, id?: number): RecordDto<T> {
  if (!value || !recordId(value.id) || (id !== undefined && value.id !== id))
    throw new Error('Sunucudan beklenmeyen kayıt döndü.');
  return value as RecordDto<T>;
}
function confirm<T extends Identified>(value: T, id?: number): RecordDto<T> {
  try { return identified(value, id); } catch { throw new UnconfirmedMutation('Sunucu işlemi doğrulayacak kaydı döndürmedi.'); }
}
function checkedPage<T extends Identified>(data: { items?: T[]; index?: number; count?: number; hasNext?: boolean; hasPrevious?: boolean }): Page<T> {
  if (!data || !Array.isArray(data.items) || !Number.isInteger(data.index) || data.index! < 0 ||
    typeof data.hasPrevious !== 'boolean' || typeof data.hasNext !== 'boolean')
    throw new Error('Sunucudan geçersiz sayfalama yanıtı döndü.');
  return { items: data.items.map(item => identified(item)), index: data.index!, count: data.count, hasPrevious: data.hasPrevious, hasNext: data.hasNext };
}
export async function listOrders(params: AdminOrderGetListParams): Promise<Page<OrderListItemDto>> {
  return checkedPage(await authorized(o => adminOrderGetList(params, o), true));
}
export async function listPayments(params: AdminPaymentGetListParams): Promise<Page<PaymentDto>> {
  return checkedPage(await authorized(o => adminPaymentGetList(params, o), true));
}
export async function getOrder(id: number) {
  const data = identified(await authorized(o => adminOrderGetById(id, o), true), id);
  if (!Array.isArray(data.items) || !Array.isArray(data.allowedNextStatuses) || !Array.isArray(data.statusHistory))
    throw new Error('Sipariş detayında ürün, geçmiş veya izinli durum bilgileri eksik.');
  return data;
}
export function nextStatuses(order: AdminOrderDto) {
  const values = Object.values(MevsimOrderStatus);
  return Array.isArray(order.allowedNextStatuses)
    ? [...new Set(order.allowedNextStatuses.filter(s => values.includes(s) && s !== order.orderStatus))] : [];
}
export async function changeOrderStatus(command: ChangeStatusMevsimOrderCommand) {
  if (!recordId(command.id) || !command.status || !Object.values(MevsimOrderStatus).includes(command.status))
    throw new Error('Geçersiz sipariş veya durum.');
  const data = confirm(await authorized(o => adminOrderChangeStatus(command, o)), command.id);
  if (data.orderStatus !== command.status) throw new UnconfirmedMutation('Sipariş durum değişikliği doğrulanamadı.');
  return data;
}
function paymentResponse(data: PaymentDto, orderId: number, expected?: PaymentDto['status']) {
  if (!data || !recordId(data.id) || data.orderId !== orderId ||
    (expected !== undefined && data.status !== expected))
    throw new UnconfirmedMutation('Ödeme işlemi sonucu doğrulanamadı.');
  return data;
}
export function paymentActions(order: AdminOrderDto) {
  // If the two documented payment status fields disagree, do not offer a mutation.
  const p = order.payment;
  if (!p || !recordId(order.id) || p.orderId !== order.id || p.status !== order.paymentStatus) return [];
  if (p.status === 'Pending') return ['confirm', 'reject'] as const;
  if (p.status === 'Rejected') return ['confirm'] as const;
  if (p.status === 'Paid' && (refundRemaining(p) ?? 0) > 0) return ['refund'] as const;
  return [];
}
export function refundRemaining(payment?: PaymentDto) {
  if (typeof payment?.receivedAmount !== 'number' || !Number.isSafeInteger(payment.receivedAmount)
    || payment.receivedAmount < 0 || !Number.isSafeInteger(payment.refundedAmount ?? 0) || (payment.refundedAmount ?? 0) < 0) return null;
  return Math.max(0, payment.receivedAmount - (payment.refundedAmount ?? 0));
}
export async function confirmPayment(command: ConfirmMevsimPaymentCommand) {
  if (!recordId(command.orderId)) throw new Error('Geçersiz sipariş.');
  return paymentResponse(await authorized(o => adminPaymentConfirm(command, o)), command.orderId, 'Paid');
}
export async function rejectPayment(command: RejectMevsimPaymentCommand) {
  if (!recordId(command.orderId)) throw new Error('Geçersiz sipariş.');
  return paymentResponse(await authorized(o => adminPaymentReject(command, o)), command.orderId, 'Rejected');
}
export async function refundPayment(command: RefundMevsimPaymentCommand) {
  if (!recordId(command.orderId)) throw new Error('Geçersiz sipariş.');
  const data = paymentResponse(await authorized(o => adminPaymentRefund(command, o)), command.orderId);
  if (!['Paid','Refunded'].includes(data.status ?? '') || !Number.isSafeInteger(data.refundedAmount) || (data.refundedAmount ?? 0) <= 0)
    throw new UnconfirmedMutation('İade kaydı doğrulanamadı.');
  return data;
}

export type Crud<T extends Identified, C> = {
  list: () => Promise<RecordDto<T>[]>;
  detail: (id: number) => Promise<RecordDto<T>>;
  save: (command: C, id?: number) => Promise<RecordDto<T>>;
  remove: (id: number) => Promise<void>;
};
function createCrud<T extends Identified, C extends object>(fns: {
  list: (options: RequestInit) => Promise<Response<T[]>>;
  detail: (id: number, options: RequestInit) => Promise<Response<T>>;
  add: (command: C, options: RequestInit) => Promise<Response<T>>;
  update: (command: C & { id: number }, options: RequestInit) => Promise<Response<T>>;
  remove: (command: { id: number }, options: RequestInit) => Promise<Response<boolean>>;
}): Crud<T, C> {
  return {
    async list() {
      const data = await authorized(fns.list, true);
      if (!Array.isArray(data)) throw new Error('Sunucudan geçersiz liste yanıtı döndü.');
      return data.map(row => identified(row));
    },
    async detail(id) {
      if (!recordId(id)) throw new Error('Geçersiz kayıt numarası.');
      return identified(await authorized(o => fns.detail(id, o), true), id);
    },
    async save(command, id) {
      if (id !== undefined && !recordId(id)) throw new Error('Geçersiz kayıt numarası.');
      const result = id === undefined ? await authorized(o => fns.add(command, o))
        : await authorized(o => fns.update({ ...command, id }, o));
      return confirm(result, id);
    },
    async remove(id) {
      if (!recordId(id)) throw new Error('Geçersiz kayıt numarası.');
      const value: unknown = await authorized(o => fns.remove({ id }, o));
      if (value !== true && value !== 'true') throw new UnconfirmedMutation('Silme işlemi sunucu tarafından doğrulanamadı.');
    },
  };
}
export const banks = createCrud<BankAccountDto, CreateMevsimBankAccountCommand>({
  list: o => adminBankAccountGetList(undefined, o), detail: adminBankAccountGetById,
  add: adminBankAccountAdd, update: adminBankAccountUpdate, remove: adminBankAccountDelete,
});
export const zones = createCrud<DeliveryZoneDto, CreateMevsimDeliveryZoneCommand>({
  list: o => adminDeliveryZoneGetList(undefined, o), detail: adminDeliveryZoneGetById,
  add: adminDeliveryZoneAdd, update: adminDeliveryZoneUpdate, remove: adminDeliveryZoneDelete,
});
export const slots = createCrud<DeliverySlotDto, CreateMevsimDeliverySlotCommand>({
  list: o => adminDeliverySlotGetList(undefined, o), detail: adminDeliverySlotGetById,
  add: adminDeliverySlotAdd, update: adminDeliverySlotUpdate, remove: adminDeliverySlotDelete,
});
export const announcements = createCrud<AnnouncementDto, CreateMevsimAnnouncementCommand>({
  list: o => adminAnnouncementGetList(undefined, o), detail: adminAnnouncementGetById,
  add: adminAnnouncementAdd, update: adminAnnouncementUpdate, remove: adminAnnouncementDelete,
});
export const campaigns = createCrud<CampaignDto, CreateMevsimCampaignCommand>({
  list: o => adminCampaignGetList(undefined, o), detail: adminCampaignGetById,
  add: adminCampaignAdd, update: adminCampaignUpdate, remove: adminCampaignDelete,
});
export function validateDeliverySettings(value: DeliverySettingsDto): Required<DeliverySettingsDto> {
  if (!value || typeof value.freeDeliveryEnabled !== 'boolean' || typeof value.pickupEnabled !== 'boolean' ||
      typeof value.deliveryEnabled !== 'boolean' || !nonnegativeInt(value.freeDeliveryThreshold) ||
      !nonnegativeInt(value.minLeadMinutes) || !nonnegativeInt(value.maxDaysAhead))
    throw new Error('Teslimat ayarları yanıtı eksik veya geçersiz.');
  return value as Required<DeliverySettingsDto>;
}
export async function getDeliverySettings() {
  return validateDeliverySettings(await authorized(adminDeliverySettingGet, true));
}
export async function saveDeliverySettings(command: UpdateMevsimDeliverySettingCommand) {
  const data = await authorized(o => adminDeliverySettingUpdate(command, o));
  try { return validateDeliverySettings(data); }
  catch { throw new UnconfirmedMutation('Teslimat ayarlarının kaydı doğrulanamadı.'); }
}
export function nonnegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
export function nonnegativeCents(text: string) {
  if (/^0+(?:[.,]0{1,2})?$/.test(text.trim())) return 0;
  return priceToCents(text);
}
export function requiredText(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error(field + ' zorunlu veya sunucudan eksik döndü.');
  return value.trim();
}
export function requiredFlag(value: unknown): boolean {
  if (typeof value !== 'boolean') throw new Error('Sunucudan aktiflik bilgisi eksik döndü.');
  return value;
}
export function optionalText(value: string) { return value.trim() || null; }
export function displayAmount(value?: number | null) {
  return nonnegativeInt(value) ? new Intl.NumberFormat('tr-TR', { style:'currency', currency:'TRY' }).format(value / 100) : '—';
}
export function isoIstanbul(local: string): string {
  // Backend contract uses Türkiye time; explicit offset avoids the operator's browser timezone.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) throw new Error('Geçerli tarih ve saat girin.');
  const wall = Date.parse(local + ':00Z');
  if (!Number.isFinite(wall) || new Date(wall).toISOString().slice(0,16) !== local) throw new Error('Geçersiz tarih veya saat.');
  return local + ':00+03:00';
}
function serverTime(value: string) {
  return /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : value + '+03:00';
}
export function timeMillis(value:string){return Date.parse(serverTime(value));}
export function localIstanbul(value?: string | null): string {
  if (!value) return '';
  const date = new Date(serverTime(value));
  if (!Number.isFinite(date.getTime())) throw new Error('Sunucudan geçersiz tarih döndü.');
  const part = new Intl.DateTimeFormat('en-CA', { timeZone:'Europe/Istanbul', year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).formatToParts(date);
  const get = (name: Intl.DateTimeFormatPartTypes) => part.find(p => p.type === name)?.value;
  return get('year') + '-' + get('month') + '-' + get('day') + 'T' + get('hour') + ':' + get('minute');
}
export function displayDate(value?: string | null): string {
  if (!value) return '—';
  // Date-only delivery strings do not get shifted by a time zone.
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value.split('-').reverse().join('.');
  const date = new Date(serverTime(value));
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat('tr-TR',{ dateStyle:'short', timeStyle:'short', timeZone:'Europe/Istanbul' }).format(date) : '—';
}
export function eventTime(local: string, now = Date.now()) {
  const time = isoIstanbul(local);
  if (Date.parse(time) > now) throw new Error('Ödeme veya iade tarihi gelecekte olamaz.');
  return time;
}
export function confirmCommand(order: AdminOrderDto, amount: string, at: string, reference: string, note: string): ConfirmMevsimPaymentCommand {
  if (!paymentActions(order).some(a => a === 'confirm') || !recordId(order.id) || !nonnegativeInt(order.totalAmount))
    throw new Error('Bu ödeme onaya uygun değil. Sipariş detayını yenileyin.');
  const receivedAmount = priceToCents(amount);
  if (receivedAmount < order.totalAmount) throw new Error('Alınan tutar sipariş toplamından az olamaz.');
  return { orderId: order.id, receivedAmount, paidAt: eventTime(at), bankReference: optionalText(reference), note: optionalText(note) };
}
export function refundCommand(order: AdminOrderDto, amount: string, at: string, note: string): RefundMevsimPaymentCommand {
  const remaining = refundRemaining(order.payment);
  if (!paymentActions(order).some(a => a === 'refund') || !recordId(order.id) || remaining === null)
    throw new Error('Bu ödeme iadeye uygun değil. Sipariş detayını yenileyin.');
  const refundedAmount = priceToCents(amount);
  if (refundedAmount > remaining) throw new Error('İade tutarı kalan alınan tutarı aşamaz.');
  return { orderId:order.id, refundedAmount, refundedAt:eventTime(at), note:optionalText(note) };
}
