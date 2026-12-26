/* eslint-disable @typescript-eslint/no-require-imports */
// Local-only contract tests. No credentials, .env loading, external APIs or real recordings.
const { test, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const { NextRequest } = require('next/server');
const { S3Client } = require('@aws-sdk/client-s3');
const { createHash } = require('node:crypto');
const Stripe = require('stripe');
const startFetch=global.fetch, startSend=S3Client.prototype.send;
const original = require.extensions['.ts'];
require.extensions['.ts'] = (module, filename) => {
  const {outputText} = ts.transpileModule(fs.readFileSync(filename,'utf8'),{
    compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}
  });
  module._compile(outputText,filename);
};
Object.assign(process.env,{
 NODE_ENV:'production', VERCEL:'1', NEXT_PUBLIC_SUPABASE_URL:'https://mock.invalid',
 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'fake', R2_ENDPOINT:'https://mock.r2.cloudflarestorage.com',
 R2_ACCESS_KEY_ID:'example',R2_SECRET_ACCESS_KEY:'mock',R2_BUCKET_NAME:'test-archive',
 STRIPE_SECRET_KEY:'fixture',GRAPHITE_PREORDER_CONFIG:JSON.stringify({countries:['US'],shippingCents:0,terms:'Fixture sale terms',automaticTax:false})
});
delete process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
delete process.env.RATE_LIMIT_SECRET;
const {POST:memos}=require('../app/api/memos/route.ts');
const shops=['checkout','equipment/checkout','graphite/checkout'].map(path=>require('../app/api/'+path+'/route.ts').POST);
if(original)require.extensions['.ts']=original;else delete require.extensions['.ts'];
const site='https://www.goodymoog.com';
const owner='22222222-2222-4222-8222-222222222222',id='99999999-9999-4999-8999-999999999999';
const other='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const clock=()=>Math.floor(Date.now()/1000);
function fakeToken(ttl=3500) {
 const payload={iat:clock(),exp:clock()+ttl};
 return 'fixture.'+Buffer.from(JSON.stringify(payload)).toString('base64url')+'.fixture';
}
const login={action:'login',email:'test@example.invalid',password:'test-only'};
const normal={id,owner_id:owner,extension:'wav',object_key:owner+'/'+id+'.wav'};
const bytes=Buffer.from('Test fixture for byte integrity. No media.');
const upload={action:'prepare',id,extension:'wav',byte_count:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),name:'sample',original_filename:'test.wav',recorded_at:'2026-01-01T00:00:00Z',duration_seconds:5};
let num=0, token, rpcOwner, rows, calls, providerStatus, logoutStatus, waf, storageCalls, postInfo;
beforeEach(()=>{
 num++; token=fakeToken();rpcOwner=true;rows=[normal];calls=[];providerStatus=200;logoutStatus=204;waf=204;storageCalls=[];postInfo=[];
});
function request(payload,options={}){
 const headers={origin:site,'content-type':'application/json','x-vercel-forwarded-for':'192.0.2.'+num,...options.headers};
 if(options.auth!==false)headers.cookie='gm_archive_session='+token;
 return new NextRequest((options.host||site)+'/api/memos',{method:'POST',headers,body:typeof payload==='string'?payload:JSON.stringify(payload)});
}
const send=(payload,options)=>memos(request(payload,options));
global.fetch=async(input,init)=>{
 const url=new URL(input);
 const path=url.pathname;
 if(path==='/.well-known/vercel/rate-limit-api/goodymoog-sensitive'){
   assert.equal(url.origin,site);
   assert.equal(new Headers(init.headers).has('cookie'),false);
   return new Response(null,{status:waf});
 }
 if(url.origin==='https://api.stripe.com')return Response.json({url:'https://checkout.stripe.com/c/pay/example'});
 assert.equal(url.origin,'https://mock.invalid');
 calls.push(path+url.search);
 assert.equal(init.cache,'no-store');
 assert.equal(init.redirect,'error');
 if(path==='/auth/v1/token')return Response.json({access_token:token,expires_in:3450},{status:providerStatus});
 if(path==='/auth/v1/logout')return new Response(null,{status:logoutStatus});
 if(path==='/auth/v1/user')return Response.json({id:owner});
 if(path==='/rest/v1/rpc/gm_is_archive_owner')return Response.json(rpcOwner);
 if(path==='/rest/v1/rpc/gm_edit_track_v3')return Response.json(rows[0]);
 if(path==='/rest/v1/rpc/gm_claim_purge')return Response.json(rows[0]);
 if(path==='/rest/v1/gm_recordings'&&init.method==='POST'){
   postInfo.push(JSON.parse(init.body));return new Response(null,{status:201});
 }
 if(path.startsWith('/rest/v1/gm_')){
   assert.equal(url.searchParams.get('owner_id'),'eq.'+owner);
   return Response.json(path.endsWith('folders')?[]:rows);
 }
 throw Error('Unexpected service request.');
};
S3Client.prototype.send=async command=>{
 storageCalls.push(command.constructor.name);
 if(command.constructor.name==='HeadObjectCommand')return {ContentLength:bytes.length,ETag:'fixture'};
 if(command.constructor.name==='GetObjectCommand')return {Body:[bytes]};
 throw Error('No external storage action allowed.');
};
// Stub the CD checkout client before any transport can run.
const priorStripe = Stripe.prototype._prepResources;
let cd;
Stripe.prototype._prepResources=function(){
 priorStripe.call(this);
 this.checkout.sessions.create=async data=>{cd=data;return {url:'https://checkout.stripe.com/c/pay/test'};};
};
after(()=>{global.fetch=startFetch;S3Client.prototype.send=startSend;Stripe.prototype._prepResources=priorStripe;});

test('Untrusted origins, malformed and oversized bodies fail before any provider call',async()=>{
 for(const [code,body,opts] of [
  [403,login,{headers:{origin:'https://example.invalid'}}],
  [403,login,{host:'https://example.invalid',headers:{origin:'https://example.invalid'}}],
  [403,login,{headers:{'sec-fetch-site':'cross-site'}}],
  [415,login,{headers:{'content-type':'text/plain'}}],[400,'{'],[400,'[]'],
  [413,'é'.repeat(12001)],[401,{action:'list_v3'},{auth:false}]]){
   const res=await send(body,opts);assert.equal(res.status,code);assert.match(res.headers.get('cache-control'),/no-store/);
 }
 assert.deepEqual(calls,[]);
});
test('Only the owner can establish a session and the cookie is scoped and non-renewing',async()=>{
 rpcOwner=false;
 const denied=await send(login);assert.equal(denied.status,401);assert.equal(denied.headers.get('set-cookie'),null);
 assert.equal((await send({action:'list_v3'})).status,403);
 assert.ok(!calls.some(x=>x.includes('gm_recordings')));
 rpcOwner=true;token=fakeToken(80);
 const ok=await send(login,{auth:false});assert.equal(ok.status,200);
 const cookie=ok.headers.get('set-cookie');
 for(const part of ['HttpOnly','Secure','SameSite=strict','Path=/api/memos','Max-Age='])assert.ok(cookie.toLowerCase().includes(part.toLowerCase()));
 assert.ok(Number(ok.headers.get('x-archive-session-ttl'))<=80);
 assert.deepEqual(await ok.json(),{ok:true});
 const list=await send({action:'list_v3'});assert.equal(list.status,200);
 assert.equal(list.headers.get('set-cookie'),null);assert.ok(Number(list.headers.get('x-archive-session-ttl'))>0);
 token=fakeToken(-10);assert.equal((await send({action:'list_v3'})).status,401);
});
test('Mixed-owner results, foreign edit results and out-of-scope object keys are refused',async()=>{
 rows=[{...normal,owner_id:other}];
 for(const action of ['list','list_v2','list_v3'])assert.equal((await send({action})).status,403);
 assert.equal((await send({action:'edit_recording_v3',id,name:'fixture',revision:0,trashed:false,favorite:false,notes:''})).status,403);
 rows=[{...normal,object_key:other+'/'+id+'.wav'}];
 assert.equal((await send({action:'play',id})).status,404);
 assert.equal((await send({action:'purge_recording',id,revision:0})).status,409);
 assert.deepEqual(storageCalls,[]);
});
test('Logout expires the cookie and requests only this session, including on provider failure',async()=>{
 for(const code of [204,500]){
   logoutStatus=code;
   const r=await send({action:'logout'});
   assert.equal(r.status,code===204?200:503);
   assert.match(r.headers.get('set-cookie'),/Max-Age=0/);
   assert.equal(calls.at(-1),'/auth/v1/logout?scope=local');
 }
});
test('Only scoped, short-lived audio links are returned',async()=>{
 for(const [action,seconds] of [['play',300],['export_audio',120],['play',60]]){
   if(seconds===60)token=fakeToken(60);
   const r=await send({action,id});assert.equal(r.status,200);
   const url=new URL((await r.json()).url);
   assert.equal(url.host,'mock.r2.cloudflarestorage.com');
   const ttl=Number(url.searchParams.get('X-Amz-Expires'));
   assert.ok(ttl>0&&ttl<=seconds);
 }
 rows=[{...normal,trashed_at:'yesterday'}];
 assert.equal((await send({action:'export_audio',id})).status,404);
 rows=[{...normal,purged_at:'yesterday'}];
 assert.equal((await send({action:'play',id})).status,404);
});
test('Uploads retain 50 MiB cap, overwrite protection, checksums and server verification',async()=>{
 rows=[];
 assert.equal((await send({...upload,byte_count:50*1024**2+1})).status,400);
 const p=await send(upload);assert.equal(p.status,200);
 const signed=await p.json();
 assert.equal(signed.headers['If-None-Match'],'*');
 assert.ok(signed.headers['x-amz-checksum-sha256']);
 assert.equal((await send({...upload,action:'finish',sha256:'0'.repeat(64)})).status,409);
 assert.equal(postInfo.length,0);
 assert.equal((await send({...upload,action:'finish'})).status,200);
 assert.equal(postInfo.length,1);
});
test('Login throttles independently of normal sync, and honors provider throttling',async()=>{
 providerStatus=429;assert.equal((await send(login)).status,429);
 providerStatus=401;
 for(let i=0;i<4;i++)assert.equal((await send(login)).status,401);
 const r=await send(login);assert.equal(r.status,429);assert.ok(Number(r.headers.get('retry-after'))>0);
 assert.equal(calls.filter(p=>p.includes('auth/v1/token')).length,5);
 assert.equal((await send({action:'list_v3'})).status,200);
});
test('Shared firewall blocks before authentication and all three checkouts',async()=>{
 waf=429;assert.equal((await send(login)).status,429);
 for(const shop of shops)assert.equal((await shop(request({}))).status,429);
 assert.equal(calls.length,0);
});
test('Checkout routes validate origins, retain configured prices and enforce the local cap',async()=>{
 const items=[{itemId:'warp-drive-cd',price:1},{action:'start',slug:'stems',amount:0},{requestId:id}];
 for(const shop of shops)assert.equal((await shop(request({},{headers:{origin:''}}))).status,403);
 for(let n=0;n<12;n++){
   const res=await shops[n%3](request(items[n%3]));assert.equal(res.status,200);
 }
 assert.equal(cd.line_items[0].price,'price_1T43muGgY4LU9is8VB2EF95m');
 for(const shop of shops)assert.equal((await shop(request({}))).status,429);
});
