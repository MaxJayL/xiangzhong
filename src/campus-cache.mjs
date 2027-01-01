// Only public, compressed campus files are stored. The key stays stable across
// deployments, so replacing a file never leaves its old versions behind.
async function cacheStorage(){
 const cache=await caches.open('xiangzhong-campus-v1')
 return {
  async get(key){
   const r=await cache.match(key)
   return r&&{version:r.headers.get('X-Asset-Version'),bytes:await r.arrayBuffer()}
  },
  put(key,value){
   return cache.put(key,new Response(value.bytes,{headers:{'X-Asset-Version':value.version}}))
  }
 }
}

// Some embedded browsers expose IndexedDB but not Cache Storage.
function database(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('xiangzhong-campus-v1',1)
  req.onerror=req.onblocked=()=>reject(Error('Storage unavailable'))
  req.onupgradeneeded=()=>req.result.createObjectStore('files')
  req.onsuccess=()=>{
   const db=req.result
   db.onversionchange=()=>db.close()
   function request(key,value){
    return new Promise((ok,fail)=>{
     const tx=db.transaction('files',value?'readwrite':'readonly')
     const table=tx.objectStore('files')
     const task=value?table.put(value,key):table.get(key)
     tx.oncomplete=()=>ok(task.result)
     tx.onabort=()=>fail(tx.error)
    })
   }
   resolve({get:request,put:request})
  }
 })
}

async function bounded(job,ms=1800){
 let timer
 try{
  return await Promise.race([job(),new Promise((_,reject)=>{
   timer=setTimeout(()=>reject(Error('Storage timeout')),ms)
  })])
 }finally{clearTimeout(timer)}
}
async function openStore(){
 for(const open of [cacheStorage,database]){
  try{return await bounded(open)}catch{}
 }
 return null
}
async function matches(bytes,version,length){
 if(bytes?.byteLength!==length)return false
 if(!globalThis.crypto?.subtle)return true
 const hash=await crypto.subtle.digest('SHA-256',bytes)
 return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')===version
}
export function campusFiles(manifest,open=openStore){
 let store,notify=()=>{}
 const stats={hits:0,loaded:0,written:0,changed:0}
 function label(){
  if(stats.changed)return '正在更新校园资源'
  if(stats.hits&&!stats.loaded)return '正在读取本地校园资源'
  if(stats.hits)return '正在补齐校园资源'
  return '正在加载校园资源'
 }
 async function read(name){
  const [version,length]=manifest[name]
  const key=new URL('campus/'+name,location.href).href
  const db=await (store??=open().catch(()=>null))
  let old
  if(db){
   try{
    old=await bounded(()=>db.get(key))
    if(old?.version===version&&await matches(old.bytes,version,length)){
     stats.hits++;notify(label())
     return old.bytes
    }
   }catch{store=Promise.resolve(null)}
  }
  if(old)stats.changed++
  stats.loaded++;notify(label())
  const url=key+'?v='+version.slice(0,16)
  let error
  for(let i=0;i<2;i++){
   try{
    const response=await fetch(url,{cache:i?'reload':'default'})
    if(!response.ok)throw Error(name+' '+response.status)
    const bytes=await response.arrayBuffer()
    if(!await matches(bytes,version,length))throw Error('校园文件不完整 '+name)
    if(db){
     try{
      await bounded(()=>db.put(key,{version,bytes}))
      stats.written++
     }catch{store=Promise.resolve(null)}
    }
    return bytes
   }catch(e){error=e}
  }
  throw error
 }
 return {read,stats,label,onStatus(fn){notify=fn}}
}
