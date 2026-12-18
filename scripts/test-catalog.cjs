// Node 24+: tests real Orval request generation against mocked fetch, never a live API.
const assert = require('node:assert/strict');
const { registerHooks } = require('node:module');
const { existsSync } = require('node:fs');
const { fileURLToPath } = require('node:url');
const { spawnSync } = require('node:child_process');
if (!process.execArgv.includes('--experimental-transform-types')) {
  const child = spawnSync(process.execPath, ['--experimental-transform-types', __filename], { stdio: 'inherit' });
  process.exit(child.status ?? 1);
}
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !specifier.endsWith('.ts')) {
      const url = new URL(specifier + '.ts', context.parentURL);
      if (existsSync(fileURLToPath(url))) return nextResolve(url.href, context);
    }
    return nextResolve(specifier, context);
  },
});
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
const user = { id: 1, name: 'Test', roles: ['admin'], isActive: true };
const category = { id: 21, name: 'Test kategori', slug: 'test-kategori', imageUrl: null, sortOrder: 2, isActive: true, productCount: 1 };
const product = { id: 17, name: 'Test ürün', slug: 'test-urun', description: 'Açıklama', shortDescription: 'Özet',
  imageUrl: 'https://statik.megriva.com/files/test-flower.webp', imageAlt: 'Önizleme', categoryIds: [21], color: 'Kırmızı',
  sortOrder: 4, isActive: true, isFeatured: true, variants: [
    { id: 101, name: 'Orta', price: 125025, sortOrder: 0, isActive: true },
    { id: 102, name: 'Büyük', price: 160000, sortOrder: 1, isActive: false },
  ], minPrice: 125025 };
let calls = [], failure = null;
async function main() {
  const api = await import('../src/admin/catalogApi.ts');
  const auth = await import('../src/auth/session.ts');
  global.fetch = async (url, options = {}) => {
    const request = new URL(url);
    const path = request.pathname;
    const headers = new Headers(options.headers);
    assert.equal(request.origin, 'https://gateway.megriva.com');
    const body = options.body instanceof FormData ? options.body : options.body ? JSON.parse(options.body) : undefined;
    calls.push({ path, query: request.searchParams, method: options.method, headers, body });
    if (path.endsWith('/Auth/Login')) return json({ accessToken: 'mock-access', refreshToken: 'mock-refresh',
      expiresAt: new Date(Date.now() + 3600000).toISOString(), user });
    if (path.endsWith('/Auth/Detail')) return json(user);
    if (path.endsWith('/Auth/RevokeToken')) return json(true);
    assert.equal(headers.get('Authorization'), 'Bearer mock-access');
    if (failure && path.endsWith(failure.path)) {
      if (failure.network) throw new TypeError('mock loss');
      return json(failure.body, failure.status ?? 200);
    }
    if (path.endsWith('/Admin/Product/GetList')) return json({ index: 1, size: 20, count: 41, pages: 3, hasPrevious: true, hasNext: true, items: [product] });
    if (path.endsWith('/Admin/Product/GetById/17')) return json(product);
    if (path.endsWith('/Admin/Product/Add')) return json({ ...product, id: 18 });
    if (path.endsWith('/Admin/Product/Update')) return json(product);
    if (path.endsWith('/Admin/Product/Delete')) return json(true);
    if (path.endsWith('/Admin/Category/GetList')) return json([category]);
    if (path.endsWith('/Admin/Category/GetById/21')) return json(category);
    if (path.endsWith('/Admin/Category/Add')) return json({ ...category, id: 22 });
    if (path.endsWith('/Admin/Category/Update')) return json(category);
    if (path.endsWith('/Admin/Category/Delete')) return json(true);
    if (path.endsWith('/Admin/File/Add')) {
      assert.ok(body instanceof FormData);
      assert.equal(headers.has('Content-Type'), false, 'Browser must supply multipart boundary');
      assert.deepEqual([...body.keys()], ['File']);
      assert.equal(body.get('File').name, 'test.webp');
      return json({ id: 31, url: 'https://statik.megriva.com/files/test-upload.webp', fileName: 'test.webp', contentType: 'image/webp', size: 4 });
    }
    throw new Error('Unexpected request ' + path);
  };
  const last = () => calls.at(-1);
  await assert.rejects(() => api.listCategories(), /giriş/);
  await auth.login({ email: 'test@example.invalid', password: 'mock-only' });
  const page = await api.listProducts({ 'PageRequest.Page': 1, 'PageRequest.PageSize': 20, Search: 'gül', IsActive: false, CategoryId: 21 });
  assert.equal(page.items[0].id, 17); assert.equal(page.index, 1); assert.equal(page.hasNext, true);
  assert.equal(last().query.get('PageRequest.Page'), '1'); assert.equal(last().query.get('PageRequest.PageSize'), '20');
  assert.equal(last().query.get('Search'), 'gül'); assert.equal(last().query.get('IsActive'), 'false'); assert.equal(last().query.get('CategoryId'), '21');
  assert.equal(last().method, 'GET');
  console.log('PASS: live product list contract, zero-based pagination, search, category, inactive filter, JWT');
  const categories = await api.listCategories();
  assert.equal(categories[0].productCount, 1);
  const cd = api.categoryDraft(await api.getCategory(21));
  assert.equal(cd.slug, 'test-kategori'); assert.deepEqual(api.categoryCommand(cd), { name: category.name, slug: category.slug, imageUrl: null, sortOrder: 2, isActive: true });
  await api.saveCategory(api.categoryCommand(cd)); assert.equal(last().method, 'POST'); assert.equal(last().body.id, undefined);
  await api.saveCategory(api.categoryCommand({ ...cd, isActive: false }), 21); assert.equal(last().method, 'PUT'); assert.equal(last().body.id, 21); assert.equal(last().body.isActive, false);
  await api.deleteCategory(21); assert.equal(last().method, 'DELETE'); assert.deepEqual(last().body, { id: 21 });
  failure = { path: '/Admin/Category/Delete', status: 400, body: { Detail: 'Aktif ürün var.' } };
  await assert.rejects(() => api.deleteCategory(21), /Aktif ürün var/); failure = null;
  console.log('PASS: category list/detail/add/update/delete and server business-rule errors');
  const d = api.productDraft(await api.getProduct(17));
  assert.equal(d.variants[0].price, '1250.25'); assert.equal(d.variants[1].isActive, false);
  assert.equal(d.variants[0].id, 101); assert.equal(d.imageUrl, product.imageUrl);
  const c = api.productCommand(d);
  assert.deepEqual(c.variants, product.variants); assert.deepEqual(c.categoryIds, [21]);
  assert.equal(c.slug, product.slug); assert.equal(c.sortOrder, 4); assert.equal(c.isFeatured, true); assert.equal(c.imageAlt, product.imageAlt);
  await api.saveProduct(c, 17);
  assert.equal(last().method, 'PUT'); assert.equal(last().body.id, 17); assert.deepEqual(last().body.variants, product.variants);
  const modified = api.productCommand({ ...d, variants: [d.variants[0], { ...api.blankVariant('Mini', 1), price: '250,99' }] });
  await api.saveProduct(modified, 17);
  assert.equal(last().body.variants[0].id, 101); assert.equal(last().body.variants[1].id, undefined);
  assert.equal(last().body.variants[1].price, 25099); assert.ok(!last().body.variants.some(v => v.id === 102));
  const fresh = api.blankProduct(); fresh.name = 'Yeni'; fresh.categoryIds = [21]; fresh.variants = [{ ...api.blankVariant('Orta'), price: '600' }];
  await api.saveProduct(api.productCommand(fresh)); assert.equal(last().method, 'POST'); assert.equal(last().body.id, undefined); assert.equal(last().body.variants[0].id, undefined);
  await api.deleteProduct(17); assert.equal(last().method, 'DELETE'); assert.deepEqual(last().body, { id: 17 });
  console.log('PASS: product detail/add/update/delete, preserved variant IDs, omitted deleted variants, real kuruş conversion');
  assert.equal(api.priceToCents('0.01'), 1); assert.equal(api.priceToCents('19,99'), 1999);
  for (const input of ['0', '-5', '', '1.001', 'NaN', '1e3', '9007199254740992']) assert.throws(() => api.priceToCents(input));
  assert.throws(() => api.productDraft({ ...product, variants: undefined }), /eksik/);
  assert.throws(() => api.productDraft({ ...product, variants: [{ ...product.variants[0], id: undefined }] }), /eksik/);
  assert.throws(() => api.productCommand({ ...d, categoryIds: [] }), /kategori/);
  assert.throws(() => api.productCommand({ ...d, variants: [] }), /varyant/);
  assert.throws(() => api.productCommand({ ...d, variants: [d.variants[0], d.variants[0]] }), /Varyant/);
  assert.throws(() => api.productCommand({ ...d, variants: [{ ...d.variants[0], isActive: false }] }), /aktif varyant/);
  assert.throws(() => api.imageUrl('javascript:alert(1)'), /HTTP/);
  console.log('PASS: draft safety, field validation and exact decimal handling');
  // Browser decode is mocked here; real canvas encoding is covered by browser QA.
  global.Image = class { naturalWidth = 100; naturalHeight = 100; async decode() {} };
  const image = new File(['mock'], 'test.webp', { type: 'image/webp' });
  assert.equal(await api.uploadImage(image), 'https://statik.megriva.com/files/test-upload.webp');
  const afterUpload = calls.length;
  for (const f of [new File(['x'], 'bad.exe', { type: 'application/octet-stream' }), new File([], 'empty.png', { type: 'image/png' }), new File([new Uint8Array(api.IMAGE_LIMIT + 1)], 'big.webp', { type: 'image/webp' })]) await assert.rejects(() => api.uploadImage(f));
  assert.equal(calls.length, afterUpload);
  await api.saveProduct({ ...c, imageUrl: 'https://statik.megriva.com/files/test-upload.webp' }, 17);
  assert.equal(last().body.imageUrl, 'https://statik.megriva.com/files/test-upload.webp');
  console.log('PASS: generated multipart File field, size/type checks, URL mapping');
  failure = { path: '/Admin/Product/GetList', body: { items: null } };
  await assert.rejects(() => api.listProducts({}), /sayfalama/);
  failure = { path: '/Admin/Product/Update', body: {} };
  await assert.rejects(() => api.saveProduct(c, 17), e => api.isUncertain(e));
  failure = { path: '/Admin/Product/Delete', body: false };
  await assert.rejects(() => api.deleteProduct(17), e => api.isUncertain(e));
  failure = { path: '/Admin/Product/Add', status: 401, body: { Detail: 'Yetki yok' } };
  let before = calls.length;
  await assert.rejects(() => api.saveProduct(c), /Yetki yok/); assert.equal(calls.length, before + 1);
  assert.equal(auth.getUser(),null);
  failure=null; await auth.login({email:'test@example.invalid',password:'mock-only'});
  failure = { path: '/Admin/Product/Add', network: true };
  before = calls.length;
  await assert.rejects(() => api.saveProduct(c), e => api.isUncertain(e)); assert.equal(calls.length, before + 1);
  failure = null;
  console.log('PASS: malformed data, unconfirmed mutations, 401/network failures without write replay');
  await auth.logout();
  console.log('All catalog contract checks passed (mock server; no production writes).');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
