import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {installAnalytics} from '../src/analytics.mjs'
function setup(path='/xiangzhong/walk.html',protocol='https:',nav={}){
 const attrs={},events=[],listeners={},script={setAttribute:(k,v)=>attrs[k]=v};let count=0;
 const w={location:{protocol,hostname:'maxjayl.github.io',pathname:path,href:'https://maxjayl.github.io'+path},navigator:nav,performance:{now:()=>128.9},addEventListener:(type,cb)=>listeners[type]=cb,setInterval:(cb,ms)=>{assert.equal(ms,240000);listeners.heartbeat=cb;},umami:{track:(...x)=>events.push(x)}};
 const d={visibilityState:'visible',createElement:()=>script,head:{appendChild:()=>count++}};return {w,d,attrs,events,listeners,script,count:()=>count};
}
const c={websiteId:'test-id',src:'https://cloud.umami.is/script.js',hostUrl:'https://gateway.umami.is'};
let f=setup();installAnalytics(c,true,f.w,f.d);f.w.xzTelemetry.ready();f.w.xzTelemetry.fail();f.script.onload();assert.deepEqual(f.events,[[],['campus_load_start'],['campus_load_ready',{duration_ms:129}]]);f.listeners.heartbeat();assert.deepEqual(f.events.at(-1),['site_active']);f.d.visibilityState='hidden';f.listeners.heartbeat();assert.equal(f.events.length,4);
f=setup();installAnalytics(c,true,f.w,f.d);f.script.onload();f.listeners.error({target:{src:'https://maxjayl.github.io/xiangzhong/player.js?v=04'}});f.w.xzTelemetry.ready();assert.deepEqual(f.events,[[],['campus_load_start'],['campus_load_failed',{duration_ms:129}]]);f.listeners.heartbeat();assert.equal(f.events.length,3);
f=setup();installAnalytics(c,true,f.w,f.d);f.script.onerror();f.w.xzTelemetry.fail();assert.deepEqual(f.events,[]);
f=setup('/xiangzhong/index.html');installAnalytics(c,false,f.w,f.d);f.script.onload();assert.deepEqual(f.events,[[]]);
f=setup('/xiangzhong/walk.html','file:');installAnalytics(c,true,f.w,f.d);assert.equal(f.count(),0);
f=setup('/xiangzhong/walk.html','https:',{globalPrivacyControl:true});installAnalytics(c,true,f.w,f.d);assert.equal(f.count(),0);
f=setup('/xiangzhong/walk.html','https:',{doNotTrack:'1'});installAnalytics(c,true,f.w,f.d);assert.equal(f.count(),0);
f=setup('/different/');installAnalytics(c,true,f.w,f.d);assert.equal(f.count(),0);
f=setup();installAnalytics(c,true,f.w,f.d);assert.equal(f.attrs['data-auto-track'],'false');assert.equal(f.attrs['data-exclude-search'],'true');assert.equal(f.attrs['data-exclude-hash'],'true');assert.equal(f.w.xzBeforeTelemetry('event',{referrer:'https://example.com/user/token?q=x#x'}).referrer,'https://example.com');
f.w.umami.track=()=>Promise.reject(Error('blocked'));f.script.onload();f.w.xzTelemetry.fail();
for(const page of ['index.html','walk.html']){ const online=readFileSync('dist/web/'+page,'utf8'),offline=readFileSync('dist/offline/'+page,'utf8');assert(online.includes('4d9b1991-be79-4d52-91b5-5ed5f1c7d303'));assert(!offline.includes('4d9b1991-be79-4d52-91b5-5ed5f1c7d303'));assert(!offline.includes('cloud.umami.is'));assert(!offline.includes('gateway.umami.is')); }
const walk=readFileSync('dist/web/walk.html','utf8');assert(walk.includes("script-src 'self' 'unsafe-inline' https://cloud.umami.is;"));assert(walk.includes("connect-src 'self' https://gateway.umami.is;"));assert(walk.includes('player.js?v=04pre2c-analytics'));
console.log('Analytics checks passed: anonymous events, offline isolation and CSP.');
