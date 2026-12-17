import {
  adminProductGetList, adminProductGetById, adminProductAdd, adminProductUpdate, adminProductDelete,
  adminCategoryGetList, adminCategoryGetById, adminCategoryAdd, adminCategoryUpdate, adminCategoryDelete,
  adminFileAdd,
} from '../api/generated/mevsim';
import type {
  AdminProductGetListParams, ProductDto, CategoryDto, ProductVariantRequest,
  CreateMevsimProductCommand, UpdateMevsimProductCommand, CreateMevsimCategoryCommand, UpdateMevsimCategoryCommand,
} from '../api/generated/models';
import { authorized } from '../auth/session';
import { ApiError, describeError } from '../api/response';

export const PAGE_SIZE = 20;
export const IMAGE_LIMIT = 5 * 1024 * 1024;
export const IMAGE_TYPES = 'image/jpeg,image/png,image/webp,image/gif';

// A malformed success response must not be treated as a saved record.
export class UnconfirmedMutation extends Error {}
export function isUncertain(error: unknown): boolean {
  return error instanceof UnconfirmedMutation || error instanceof TypeError || error instanceof SyntaxError ||
    (error instanceof ApiError && error.status >= 500) ||
    (error instanceof DOMException && ['AbortError', 'TimeoutError'].includes(error.name));
}
export function mutationError(error: unknown): string {
  return isUncertain(error)
    ? describeError(error) + ' İşlem sonucunu listeden doğrulamadan tekrar göndermeyin.'
    : describeError(error);
}

export function recordId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= 2147483647;
}
function integer32(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= -2147483648 && value <= 2147483647;
}
function requireRecord<T extends { id?: number; name?: string }>(value: T, id?: number): T & { id: number; name: string } {
  if (!value || !recordId(value.id) || typeof value.name !== 'string' || (id !== undefined && value.id !== id))
    throw new Error('Sunucudan eksik veya beklenmeyen kayıt döndü.');
  return value as T & { id: number; name: string };
}
function confirmRecord<T extends { id?: number; name?: string }>(value: T, id?: number) {
  try { return requireRecord(value, id); }
  catch { throw new UnconfirmedMutation('Sunucu kaydedilen kaydı doğrulayamadı.'); }
}
function confirmDelete(value: unknown) {
  if (value !== true && value !== 'true') throw new UnconfirmedMutation('Sunucu silme işlemini onaylamadı.');
}
export type CatalogProduct = ProductDto & { id: number; name: string };
export type CatalogCategory = CategoryDto & { id: number; name: string };
export type ProductPage = { items: CatalogProduct[]; index: number; count?: number; hasPrevious: boolean; hasNext: boolean };

export async function listProducts(params: AdminProductGetListParams): Promise<ProductPage> {
  const data = await authorized(o => adminProductGetList(params, o), true);
  if (!data || !Array.isArray(data.items) || !Number.isInteger(data.index) || data.index! < 0 ||
      typeof data.hasNext !== 'boolean' || typeof data.hasPrevious !== 'boolean')
    throw new Error('Ürün listesi yanıtı beklenen sayfalama biçiminde değil.');
  return { items: data.items.map(p => requireRecord(p)), index: data.index!, count: data.count,
    hasPrevious: data.hasPrevious, hasNext: data.hasNext };
}
export async function listCategories(): Promise<CatalogCategory[]> {
  const data = await authorized(o => adminCategoryGetList(undefined, o), true);
  if (!Array.isArray(data)) throw new Error('Kategori listesi yanıtı beklenen biçimde değil.');
  return data.map(c => requireRecord(c));
}
export async function getProduct(id: number) {
  return requireRecord(await authorized(o => adminProductGetById(id, o), true), id);
}
export async function getCategory(id: number) {
  return requireRecord(await authorized(o => adminCategoryGetById(id, o), true), id);
}
export async function saveProduct(command: CreateMevsimProductCommand | UpdateMevsimProductCommand, id?: number) {
  const value = id === undefined
    ? await authorized(o => adminProductAdd(command, o))
    : await authorized(o => adminProductUpdate({ ...command, id }, o));
  return confirmRecord(value, id);
}
export async function saveCategory(command: CreateMevsimCategoryCommand | UpdateMevsimCategoryCommand, id?: number) {
  const value = id === undefined
    ? await authorized(o => adminCategoryAdd(command, o))
    : await authorized(o => adminCategoryUpdate({ ...command, id }, o));
  return confirmRecord(value, id);
}
export async function deleteProduct(id: number) {
  confirmDelete(await authorized(o => adminProductDelete({ id }, o)));
}
export async function deleteCategory(id: number) {
  confirmDelete(await authorized(o => adminCategoryDelete({ id }, o)));
}
export function imageUrl(value: string): string | null {
  const url = value.trim();
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (['https:', 'http:'].includes(parsed.protocol) && !parsed.username && !parsed.password) return url;
  } catch { /* invalid URL */ }
  throw new Error('Görsel adresi geçerli bir HTTP veya HTTPS bağlantısı olmalı.');
}
export function previewUrl(value?: string | null): string | undefined {
  try { return imageUrl(value ?? '') ?? undefined; } catch { return undefined; }
}
export function checkImage(file: File) {
  if (!IMAGE_TYPES.split(',').includes(file.type) || file.size <= 0 || file.size > IMAGE_LIMIT)
    throw new Error('JPG, PNG, WebP veya GIF seçin (en fazla 5 MB).');
}
export async function uploadImage(file: File) {
  checkImage(file);
  const data = await authorized(o => adminFileAdd({ File: file }, o));
  if (!data || !recordId(data.id) || typeof data.url !== 'string' || !previewUrl(data.url))
    throw new UnconfirmedMutation('Sunucu yüklenen görselin adresini doğrulayamadı.');
  return data.url;
}

// Decimal string conversion avoids floating point rounding, including comma input.
export function priceToCents(input: string): number {
  const value = input.trim().replace(',', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) throw new Error('Fiyat pozitif olmalı ve en fazla iki ondalık basamak içermeli.');
  const [whole, fraction = ''] = value.split('.');
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(result) || result <= 0) throw new Error('Geçerli pozitif fiyat girin.');
  return result;
}
export function centsToPrice(cents: number): string {
  if (!Number.isSafeInteger(cents) || cents < 0) throw new Error('Sunucudan geçersiz varyant fiyatı döndü.');
  return (Math.floor(cents / 100)) + '.' + String(cents % 100).padStart(2, '0');
}
export function orderNumber(value: string): number {
  if (!value.trim() || !/^-?\d+$/.test(value.trim()) || !integer32(Number(value))) throw new Error('Sıralama için geçerli tam sayı girin.');
  return Number(value);
}
export type CategoryDraft = { name: string; slug: string; imageUrl: string; sortOrder: string; isActive: boolean };
export type VariantDraft = { key: string; id?: number; name: string; price: string; sortOrder: string; isActive: boolean };
export type ProductDraft = CategoryDraft & {
  description: string; shortDescription: string; imageAlt: string; color: string; isFeatured: boolean;
  categoryIds: number[]; variants: VariantDraft[];
};
export function blankCategory(): CategoryDraft {
  return { name: '', slug: '', imageUrl: '', sortOrder: '0', isActive: true };
}
export function blankVariant(name = '', sortOrder = 0): VariantDraft {
  return { key: crypto.randomUUID(), name, price: '', sortOrder: String(sortOrder), isActive: true };
}
export function blankProduct(): ProductDraft {
  return { ...blankCategory(), description: '', shortDescription: '', imageAlt: '', color: '', isFeatured: false,
    categoryIds: [], variants: ['Küçük', 'Orta', 'Büyük'].map((name, i) => blankVariant(name, i)) };
}
export function categoryDraft(data: CatalogCategory): CategoryDraft {
  if (typeof data.isActive !== 'boolean' || !integer32(data.sortOrder) || typeof data.slug !== 'string')
    throw new Error('Kategori detayı eksik; kayıt değiştirilmedi.');
  return { name: data.name, slug: data.slug, imageUrl: data.imageUrl ?? '', sortOrder: String(data.sortOrder), isActive: data.isActive };
}
export function productDraft(data: CatalogProduct): ProductDraft {
  if (!Array.isArray(data.categoryIds) || !data.categoryIds.every(recordId) ||
      !Array.isArray(data.variants) || typeof data.isFeatured !== 'boolean')
    throw new Error('Ürün detayı eksik (kategori veya varyant verisi); kayıt değiştirilmedi.');
  const variants = data.variants.map(v => {
    if (!recordId(v.id) || typeof v.name !== 'string' || typeof v.price !== 'number' ||
        !integer32(v.sortOrder) || typeof v.isActive !== 'boolean')
      throw new Error('Varyant bilgileri eksik; kayıt değiştirilmedi.');
    return { key: String(v.id), id: v.id, name: v.name, price: centsToPrice(v.price), sortOrder: String(v.sortOrder), isActive: v.isActive };
  });
  if (new Set(variants.map(v => v.id)).size !== variants.length) throw new Error('Sunucudan tekrarlanan varyant kimliği döndü.');
  return { ...categoryDraft(data), description: data.description ?? '', shortDescription: data.shortDescription ?? '',
    imageAlt: data.imageAlt ?? '', color: data.color ?? '', isFeatured: data.isFeatured, categoryIds: [...data.categoryIds], variants };
}
const optional = (value: string) => value.trim() || null;
export function categoryCommand(draft: CategoryDraft): CreateMevsimCategoryCommand {
  if (!draft.name.trim()) throw new Error('Ad zorunlu.');
  return { name: draft.name.trim(), slug: optional(draft.slug), imageUrl: imageUrl(draft.imageUrl),
    sortOrder: orderNumber(draft.sortOrder), isActive: draft.isActive };
}
export function productCommand(draft: ProductDraft): CreateMevsimProductCommand {
  if (!draft.categoryIds.length || !draft.categoryIds.every(recordId)) throw new Error('En az bir kategori seçin.');
  if (!draft.variants.length) throw new Error('En az bir varyant ekleyin.');
  if (draft.isActive && !draft.variants.some(v => v.isActive)) throw new Error('Aktif ürün için en az bir aktif varyant gerekli.');
  const names = new Set<string>();
  const variants: ProductVariantRequest[] = draft.variants.map(v => {
    const name = v.name.trim();
    if (!name || names.has(name.toLocaleLowerCase('tr'))) throw new Error('Varyant adları boş veya aynı olamaz.');
    names.add(name.toLocaleLowerCase('tr'));
    return { ...(v.id === undefined ? {} : { id: v.id }), name, price: priceToCents(v.price),
      sortOrder: orderNumber(v.sortOrder), isActive: v.isActive };
  });
  return { ...categoryCommand(draft), description: optional(draft.description), shortDescription: optional(draft.shortDescription),
    imageAlt: optional(draft.imageAlt), color: optional(draft.color), isFeatured: draft.isFeatured,
    categoryIds: [...new Set(draft.categoryIds)], variants };
}
