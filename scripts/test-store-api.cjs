// Node 24+, no network access: every API response is a test fixture.
const assert = require('node:assert/strict');
const { registerHooks } = require('node:module');
const { existsSync } = require('node:fs');
const { fileURLToPath } = require('node:url');
const { spawnSync } = require('node:child_process');
if (!process.execArgv.includes('--experimental-transform-types')) {
  const child = spawnSync(process.execPath, ['--experimental-transform-types', __filename], { stdio: 'inherit' });
  process.exit(child.status ?? 1);
}
registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !specifier.endsWith('.ts')) {
    const url = new URL(specifier + '.ts', context.parentURL);
    if (existsSync(fileURLToPath(url))) return nextResolve(url.href, context);
  }
  return nextResolve(specifier, context);
}});
const publicBank = { id: 8, bankName: 'Test bankası', accountName: 'Test hesabı', iban: 'TEST-IBAN' };
const item = { productId: 101, variantId: 201, quantity: 2, cardMessage: 'Test' };
const line = { ...item, productName: 'Test çiçeği', variantName: 'Varyant', unitPrice: 12345, totalPrice: 24690 };
const command = { items: [item], deliveryMode: 'Delivery', deliveryZoneId: 3, deliveryDate: '2027-01-01', deliverySlotId: 4 };
const q = { quoteId: 'quote-1', expiresAt: new Date(Date.now()+600000).toISOString(), currency:'TRY', items:[line], subtotal:24690, deliveryFee:1000, totalAmount:25690 };
const order = { id: 42, orderNumber:'TEST-ORDER', currency:'TRY', totalAmount:q.totalAmount, bankAccountSnapshot:{ bankAccountId:8, bankName:'Test bankası', accountName:'Test hesabı', iban:'TEST-IBAN' } };
const product = { id:101, name:'Test çiçeği', slug:'test-cicegi', variants:[{ id:201, name:'Varyant', price:12345, isActive:true },{ id:202, name:'Gizli', price:1, isActive:false }] };
const asJson = (data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}});
let calls = [], addResponses = [];
global.fetch = async (url,opts={}) => {
  const u = new URL(url), path = u.pathname.replace('/mevsim/',''), headers = new Headers(opts.headers);
  assert.equal(u.origin,'https://gateway.megriva.com');
  assert.equal(headers.get('authorization'),null);
  assert.equal(headers.get('accept'),'application/json');
  assert.equal(opts.credentials,'omit');
  const body = opts.body ? JSON.parse(opts.body) : undefined;
  calls.push({ path, params:u.searchParams, body, key:headers.get('idempotency-key') });
  if(path==='Product/GetList')return asJson({index:0,count:1,hasNext:false,hasPrevious:false,items:[product]});
  if(path.startsWith('Product/GetBy'))return asJson(product);
  if(path==='Product/GetFeatured')return asJson([product]);
  if(path==='Category/GetList')return asJson([
    {id:1,name:'  SAKSI   ÇİÇEKLERİ ',slug:'test',sortOrder:5},
    {id:2,name:'DÜĞÜN-NİŞAN-AÇILIŞ ÇİÇEKLERİ',slug:'dugun-nisan-acilis',sortOrder:10},
    {id:3,name:'orkideler',slug:'orkideler',sortOrder:11},
    {id:4,name:'GÜLLER VE LALELER',slug:'guller-laleler',sortOrder:20},
    {id:5,name:'Gizli',slug:'gizli',isActive:false}
  ]);
  if(path==='Announcement/GetList')return asJson([{id:1,text:'Sunucu duyurusu'}]);
  if(path==='Campaign/GetList')return asJson([{id:2,title:'Sunucu kampanyası',placement:u.searchParams.get('Placement'),revision:7}]);
  if(path==='DeliverySetting/Get')return asJson({deliveryEnabled:true,pickupEnabled:true,minLeadMinutes:30,maxDaysAhead:14});
  if(path==='DeliveryZone/GetList')return asJson([{id:3,name:'Test bölge',deliveryFee:1000}]);
  if(path==='DeliverySlot/GetList')return asJson([{id:4,startTime:'10:00',endTime:'12:00',isAvailable:true},{id:5,startTime:'12:00',endTime:'14:00',isAvailable:false}]);
  if(path==='BankAccount/GetList')return asJson([publicBank]);
  if(path==='Order/Quote')return asJson(q);
  if(path==='Order/Add'){const result=addResponses.shift();assert.ok(result);if(result instanceof Error)throw result;return asJson(result.body,result.status);}
  throw Error('Unexpected mock '+path);
};
(async()=>{
  const api=await import('../src/api/storeApi.ts');
  const p=await api.products({CategorySlug:'test',Search:'gül',MaxPrice:25000,SortBy:'PriceAsc','PageRequest.Page':0,'PageRequest.PageSize':20});
  assert.equal(p.items[0].variants.length,1);assert.equal(api.productMin(p.items[0]),12345);
  assert.equal(calls.at(-1).params.get('MaxPrice'),'25000');
  assert.equal(calls.at(-1).params.get('PageRequest.Page'),'0');
  await api.product('test-cicegi');assert.match(calls.at(-1).path,/GetBySlug\/test-cicegi/);
  await api.product('101');assert.match(calls.at(-1).path,/GetById\/101/);
  await api.featured(); assert.equal(calls.at(-1).params.get('Limit'),'4');
  const categoryList=await api.categories();
  assert.deepEqual(categoryList.map(c=>[c.id,c.name,c.slug,c.sortOrder]),[
    [1,'Saksı Çiçekleri','test',5],
    [2,'Düğün – Nişan – Açılış Çiçekleri','dugun-nisan-acilis',10],
    [3,'Orkideler','orkideler',11],
    [4,'Güller ve Laleler','guller-laleler',20],
  ]);
  const {categoryLabel}=await import('../src/lib/categoryLabel.ts');
  for(const [raw,label] of [
    ['İTHAL ÇİÇEKLER','İthal Çiçekler'],['vAzO aRaNjMaNlArI','Vazo Aranjmanları'],
    ['güller,laleler / ORKİDELER','Güller, Laleler / Orkideler'],
    ['  ÇİÇEK  &  HEDİYE  ','Çiçek & Hediye'],['ıhlamur ile İRİ GÜLLER','Ihlamur ile İri Güller']
  ]) { assert.equal(categoryLabel(raw),label); assert.equal(categoryLabel(label),label); }
  console.log('PASS: Turkish category typography, separators, order, IDs and slugs');
  assert.equal((await api.announcements())[0].text,'Sunucu duyurusu');
  await api.campaigns('Popup');assert.equal(calls.at(-1).params.get('Placement'),'Popup');
  assert.equal((await api.deliverySettings()).maxDaysAhead,14);
  assert.equal((await api.zones())[0].deliveryFee,1000);
  assert.equal((await api.slots({Date:'2027-01-01',Mode:'Delivery',ZoneId:3})).length,1);
  assert.equal(calls.at(-1).params.get('ZoneId'),'3');
  const bank=await api.banks(); assert.equal(bank[0].iban,undefined);
  assert.equal((await api.quote(command)).totalAmount,25690);
  assert.deepEqual(calls.at(-1).body,command);
  assert.throws(()=>api.validateQuote({...q,totalAmount:1},command),/doğrulanamadı/);
  assert.throws(()=>api.validateQuote({...q,items:[{...line,variantId:999}]},command),/doğrulanamadı/);
  assert.throws(()=>api.validateQuote({...q,currency:'USD'},command),/doğrulanamadı/);
  const attempt={key:'same-request-key',command:{...command,bankAccountId:8,quoteId:q.quoteId,senderName:'Test',senderPhone:'00000000000'}};
  addResponses.push({status:200,body:{isCreated:false,reason:'PriceChanged',quote:{...q,quoteId:'quote-2'}}});
  const changed=await api.createOrder(attempt);
  assert.equal(changed.created,false);assert.equal(changed.quote.quoteId,'quote-2');
  addResponses.push(new TypeError('network'),{status:201,body:{isCreated:true,reason:'Created',order}});
  await assert.rejects(()=>api.createOrder(attempt));
  const result=await api.createOrder(attempt);
  assert.equal(result.created,true);assert.equal(result.order.orderNumber,'TEST-ORDER');
  assert.deepEqual(calls.at(-1),calls.at(-2));
  addResponses.push({status:200,body:{isCreated:true,reason:'Created',order:{...order,bankAccountSnapshot:undefined}}});
  await assert.rejects(()=>api.createOrder(attempt),/doğrulanamadı/);
  addResponses.push({status:200,body:{isCreated:true,reason:'Created',order}});
  assert.equal((await api.createOrder(attempt)).created,true);
  assert.equal(api.safeImage('javascript:alert(1)'),undefined);
  assert.equal(api.safeImage('http://statik.megriva.com/files/a.webp'),undefined);
  assert.equal(api.safeImage('https://statik.megriva.com.evil.invalid/a.webp'),undefined);
  assert.equal(api.safeImage('https://statik.megriva.com/files/a.webp'),'https://statik.megriva.com/files/a.webp');
  console.log('PASS: public Orval, filters, delivery, banks, quote invariants, idempotency header, explicit server receipt, invalid responses');
})().catch(e=>{console.error(e);process.exit(1);});
