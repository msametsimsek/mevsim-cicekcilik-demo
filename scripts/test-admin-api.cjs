// Node 24+; mock all HTTP calls. This test never writes to Mevsim's live API.
const assert=require('node:assert/strict');
const {registerHooks}=require('node:module');
const {existsSync}=require('node:fs');
const {fileURLToPath}=require('node:url');
const {spawnSync}=require('node:child_process');
if(!process.execArgv.includes('--experimental-transform-types')){
  const child=spawnSync(process.execPath,['--experimental-transform-types',__filename],{stdio:'inherit'});
  process.exit(child.status??1);
}
registerHooks({resolve(specifier,context,nextResolve){
  if(specifier.startsWith('.')&&context.parentURL?.startsWith('file:')&&!specifier.endsWith('.ts')){
    const url=new URL(specifier+'.ts',context.parentURL);
    if(existsSync(fileURLToPath(url)))return nextResolve(url.href,context);
  }
  return nextResolve(specifier,context);
}});
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}});
const user={id:1,roles:['admin'],isActive:true};
const bank={id:11,bankName:'Test Banka',accountName:'Test Hesap',iban:'TR000000000000000000000000',isActive:true,sortOrder:0};
const zone={id:12,name:'Test Bölge',deliveryFee:15990,sortOrder:0,isActive:true};
const slot={id:13,startTime:'10:00',endTime:'12:00',isActive:true};
const announcement={id:14,text:'Test duyuru',isActive:true,sortOrder:0};
const campaign={id:15,title:'Test kampanya',description:'Test',placement:'Popup',imageUrl:null,buttonText:'Keşfet',buttonUrl:'/cicekler',startsAt:'2026-01-01T10:00:00+03:00',endsAt:null,isActive:true,sortOrder:0,revision:2};
const settings={freeDeliveryEnabled:true,freeDeliveryThreshold:150000,pickupEnabled:true,deliveryEnabled:true,minLeadMinutes:30,maxDaysAhead:14};
const payment={id:21,orderId:31,orderNumber:'MC-TEST',amount:125000,receivedAmount:null,refundedAmount:null,status:'Pending',bankAccountId:11};
const order={id:31,orderNumber:'MC-TEST',items:[{id:41,productId:51,variantId:52,productName:'Test ürün',variantName:'Orta',quantity:1,unitPrice:125000,totalPrice:125000}],senderName:'Test',senderPhone:'00000000000',deliveryMode:'Pickup',totalAmount:125000,subtotal:125000,deliveryFee:0,bankAccountSnapshot:{bankAccountId:11,bankName:'Test Banka',accountName:'Test',iban:bank.iban},paymentStatus:'Pending',orderStatus:'Received',payment,allowedNextStatuses:['Cancelled'],statusHistory:[]};
const page=items=>({index:0,size:20,count:items.length,pages:1,hasPrevious:false,hasNext:false,items});
let calls=[],fault=null;
async function main(){
  const api=await import('../src/admin/operationsApi.ts');
  const auth=await import('../src/auth/session.ts');
  const catalog=await import('../src/admin/catalogApi.ts');
  global.fetch=async(url,options={})=>{
    const u=new URL(url),path=u.pathname,headers=new Headers(options.headers),body=options.body?JSON.parse(options.body):undefined;
    assert.equal(u.origin,'https://gateway.megriva.com');calls.push({path,query:u.searchParams,method:options.method,body,headers});
    if(path.endsWith('/Auth/Login'))return json({accessToken:'test-access',refreshToken:'test-refresh',expiresAt:new Date(Date.now()+3600000).toISOString(),user});
    if(path.endsWith('/Auth/Detail'))return json(user);
    if(path.endsWith('/Auth/RevokeToken'))return json(true);
    assert.equal(headers.get('Authorization'),'Bearer test-access');
    if(fault&&path.endsWith(fault.path)){if(fault.network)throw new TypeError('simulated loss');return json(fault.body,fault.status??200);}
    if(path.endsWith('/Admin/Order/GetList'))return json(page([order]));
    if(path.endsWith('/Admin/Order/GetById/31'))return json(order);
    if(path.endsWith('/Admin/Order/ChangeStatus'))return json({...order,orderStatus:body.status});
    if(path.endsWith('/Admin/Payment/GetList'))return json(page([payment]));
    if(path.endsWith('/Admin/Payment/Confirm'))return json({...payment,status:'Paid',receivedAmount:body.receivedAmount,paidAt:body.paidAt});
    if(path.endsWith('/Admin/Payment/Reject'))return json({...payment,status:'Rejected'});
    if(path.endsWith('/Admin/Payment/Refund'))return json({...payment,status:'Refunded',receivedAmount:125000,refundedAmount:body.refundedAmount,refundedAt:body.refundedAt});
    if(path.endsWith('/Admin/DeliverySetting/Get'))return json(settings);
    if(path.endsWith('/Admin/DeliverySetting/Update'))return json({...settings,...body});
    for(const [entity,record] of Object.entries({BankAccount:bank,DeliveryZone:zone,DeliverySlot:slot,Announcement:announcement,Campaign:campaign})){
      const prefix='/Admin/'+entity+'/';
      if(path.endsWith(prefix+'GetList'))return json([record]);
      if(path.endsWith(prefix+'GetById/'+record.id))return json(record);
      if(path.endsWith(prefix+'Add'))return json({...record,...body,id:record.id+100});
      if(path.endsWith(prefix+'Update'))return json({...record,...body});
      if(path.endsWith(prefix+'Delete'))return json(true);
    }
    throw new Error('Unexpected mock path '+path);
  };
  const last=()=>calls.at(-1);
  await assert.rejects(()=>api.listOrders({}),/giriş/);
  await auth.login({email:'test@example.invalid',password:'mock'});
  const items=await api.listOrders({Search:'MC-TEST',OrderStatus:'Received',PaymentStatus:'Pending',DeliveryMode:'Pickup','PageRequest.Page':0,'PageRequest.PageSize':20});
  assert.equal(items.items[0].id,31);assert.equal(last().query.get('PageRequest.Page'),'0');assert.equal(last().query.get('OrderStatus'),'Received');assert.equal(last().query.get('PaymentStatus'),'Pending');assert.equal(last().query.get('DeliveryMode'),'Pickup');
  assert.equal(last().method,'GET');
  const detail=await api.getOrder(31);assert.equal(detail.payment.orderId,31);assert.deepEqual(api.nextStatuses(detail),['Cancelled']);
  await api.changeOrderStatus({id:31,status:'Cancelled',note:'Test'});assert.equal(last().method,'PUT');assert.deepEqual(last().body,{id:31,status:'Cancelled',note:'Test'});
  assert.deepEqual(api.nextStatuses({...detail,allowedNextStatuses:['Received','Preparing','Preparing','Fake']}),['Preparing']);
  fault={path:'/Admin/Order/GetById/31',body:{id:31,items:[]}};await assert.rejects(()=>api.getOrder(31),/eksik/);fault=null;
  console.log('PASS: real order list pagination/filters, detail, allowedNextStatuses and status update');
  const plist=await api.listPayments({Search:'MC-TEST',Status:'Pending',BankAccountId:11,'PageRequest.Page':0,'PageRequest.PageSize':20});
  assert.equal(plist.items[0].orderId,31);assert.equal(last().query.get('Status'),'Pending');assert.equal(last().query.get('BankAccountId'),'11');
  assert.deepEqual(api.paymentActions(detail),['confirm','reject']);
  assert.deepEqual(api.paymentActions({...detail,paymentStatus:'Paid'}),[]);
  const at='2025-01-01T12:34';
  assert.throws(()=>api.confirmCommand(detail,'1200',at,'',''),/az olamaz/);
  assert.throws(()=>api.confirmCommand(detail,'1250','2099-01-01T00:00','',''),/gelecekte/);
  const confirm=api.confirmCommand(detail,'1250,25',at,'REF','test');
  assert.deepEqual(confirm,{orderId:31,receivedAmount:125025,paidAt:'2025-01-01T12:34:00+03:00',bankReference:'REF',note:'test'});
  await api.confirmPayment(confirm);assert.equal(last().method,'PUT');assert.deepEqual(last().body,confirm);
  await api.rejectPayment({orderId:31,note:'Test'});assert.deepEqual(last().body,{orderId:31,note:'Test'});
  const paid={...detail,paymentStatus:'Paid',payment:{...payment,status:'Paid',receivedAmount:125000,refundedAmount:25000}};
  assert.deepEqual(api.paymentActions(paid),['refund']);assert.equal(api.refundRemaining(paid.payment),100000);
  assert.throws(()=>api.refundCommand(paid,'1000.01',at,''),/aşamaz/);
  const refund=api.refundCommand(paid,'999.99',at,'Test iade');
  await api.refundPayment(refund);assert.equal(last().body.refundedAmount,99999);assert.equal(last().body.orderId,31);
  assert.equal(api.localIstanbul('2025-01-01T09:34:00Z'),'2025-01-01T12:34');
  assert.equal(api.localIstanbul('2025-01-01T12:34:00'),'2025-01-01T12:34');
  assert.throws(()=>api.isoIstanbul('2025-02-30T00:00'),/Geçersiz/);
  assert.equal(api.nonnegativeCents('0,00'),0);assert.equal(api.nonnegativeCents('15.99'),1599);
  console.log('PASS: separate payment endpoint and manual confirm/reject/refund payloads, exact kuruş, Türkiye time, amount/date guards');
  const modules=[
    [api.banks,'BankAccount',bank,{bankName:'Test',accountName:'Test',iban:bank.iban,isActive:false,sortOrder:1}],
    [api.zones,'DeliveryZone',zone,{name:'Test',deliveryFee:1550,sortOrder:2,isActive:true}],
    [api.slots,'DeliverySlot',slot,{startTime:'09:00',endTime:'10:00',isActive:false}],
    [api.announcements,'Announcement',announcement,{text:'Yeni',sortOrder:3,isActive:true}],
    [api.campaigns,'Campaign',campaign,{title:'Yeni',description:null,placement:'Banner',imageUrl:'https://statik.megriva.com/files/test-campaign.webp',startsAt:null,endsAt:'2026-01-01T10:00:00+03:00',buttonText:null,buttonUrl:null,isActive:true,sortOrder:0}],
  ];
  for(const [crud,entity,row,command] of modules){
    assert.equal((await crud.list())[0].id,row.id);assert.equal(last().path,'/mevsim/Admin/'+entity+'/GetList');
    assert.equal((await crud.detail(row.id)).id,row.id);
    const added=await crud.save(command);assert.equal(added.id,row.id+100);assert.equal(last().method,'POST');assert.deepEqual(last().body,command);
    await crud.save(command,row.id);assert.equal(last().method,'PUT');assert.deepEqual(last().body,{...command,id:row.id});
    await crud.remove(row.id);assert.equal(last().method,'DELETE');assert.deepEqual(last().body,{id:row.id});
  }
  console.log('PASS: all 25 bank, delivery zone/slot, announcement, campaign CRUD operations');
  assert.deepEqual(await api.getDeliverySettings(),settings);assert.equal(last().method,'GET');
  await api.saveDeliverySettings({...settings,freeDeliveryEnabled:false});assert.equal(last().method,'PUT');assert.equal(last().body.freeDeliveryEnabled,false);
  fault={path:'/Admin/DeliverySetting/Get',body:{freeDeliveryEnabled:true}};await assert.rejects(()=>api.getDeliverySettings(),/eksik/);fault=null;
  console.log('PASS: delivery general settings GET/PUT, malformed response rejection');
  fault={path:'/Admin/BankAccount/Delete',status:400,body:{Detail:'Aktif sipariş var.'}};await assert.rejects(()=>api.banks.remove(11),/Aktif sipariş var/);
  fault={path:'/Admin/Announcement/Delete',body:false};await assert.rejects(()=>api.announcements.remove(14),e=>catalog.isUncertain(e));
  fault={path:'/Admin/Campaign/Update',body:{id:999}};await assert.rejects(()=>api.campaigns.save({title:'test'},15),e=>catalog.isUncertain(e));
  fault={path:'/Admin/Payment/Confirm',body:{id:21,orderId:999,status:'Paid'}};await assert.rejects(()=>api.confirmPayment(confirm),e=>catalog.isUncertain(e));
  let before=calls.length;
  fault={path:'/Admin/Payment/Refund',network:true};await assert.rejects(()=>api.refundPayment(refund),e=>catalog.isUncertain(e));assert.equal(calls.length,before+1);
  before=calls.length;
  fault={path:'/Admin/Payment/Confirm',status:401,body:{Detail:'Yetki yok'}};await assert.rejects(()=>api.confirmPayment(confirm),/Yetki yok/);assert.equal(calls.length,before+1);
  fault=null;await auth.logout();assert.equal(auth.getUser(),null);
  await assert.rejects(()=>api.listPayments({}),/giriş/);
  console.log('PASS: API business errors, mismatched/malformed responses, ambiguous writes and no replay; auth required');
  console.log('All admin API contract checks passed. No live API calls.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
