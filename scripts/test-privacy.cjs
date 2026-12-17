// Test preference data without network or browser access.
const assert=require('node:assert/strict');
const {registerHooks}=require('node:module');
const {spawnSync}=require('node:child_process');
const {existsSync}=require('node:fs');
const {fileURLToPath}=require('node:url');
if(!process.execArgv.includes('--experimental-transform-types')){
 const child=spawnSync(process.execPath,['--experimental-transform-types',__filename],{stdio:'inherit'});
 process.exit(child.status??1);
}
registerHooks({resolve(specifier,context,next){
 if(specifier.startsWith('.')&&context.parentURL?.startsWith('file:')&&!specifier.endsWith('.ts')){
  const url=new URL(specifier+'.ts',context.parentURL);
  if(existsSync(fileURLToPath(url)))return next(url.href,context);
 }
 return next(specifier,context);
}});
(async()=>{
 const s=await import('../src/privacy/consentStorage.ts');
 const u=await import('../src/api/urlSafety.ts');
 const now=Date.now(), data=new Map();
 global.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 assert.equal(s.readPreference(),null);
 s.writePreference(s.makePreference(false,now));
 assert.equal(s.readPreference().externalMap,false);
 s.writePreference(s.makePreference(true,now));
 assert.equal(s.readPreference().externalMap,true);
 assert.equal(s.parsePreference(data.get(s.CONSENT_KEY),now+s.CONSENT_TTL),null);
 assert.equal(s.parsePreference(JSON.stringify({...s.makePreference(true,now),version:999}),now),null);
 assert.equal(s.parsePreference('broken',now),null);
 assert.equal(s.parsePreference(JSON.stringify(s.makePreference(true,now+5000)),now),null);
 data.set(s.CONSENT_KEY,JSON.stringify(s.makePreference(true,now-s.CONSENT_TTL)));
 assert.equal(s.readPreference(),null);assert.equal(data.size,0);
 assert.equal(u.safeMediaUrl('https://statik.megriva.com/files/image.webp'),'https://statik.megriva.com/files/image.webp');
 assert.equal(u.safeMediaUrl('https://example.invalid/track.gif'),undefined);
 assert.equal(u.safeExternalUrl('https://example.invalid/page'),'https://example.invalid/page');
 assert.equal(u.safeExternalUrl('javascript:alert(1)'),undefined);
 console.log('PASS: preference rejection/acceptance, expiration, version, malformed/future records, approved media and safe external links');
})().catch(e=>{console.error(e);process.exit(1)});
