import {campusFiles} from '../src/campus-cache.mjs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
globalThis.location={href:'https://example.org/xiangzhong/walk.html?place=field'}
const source={'one.bin':'alpha','two.webp':'bravo'}
const manifest=()=>Object.fromEntries(Object.entries(source).map(([k,v])=>[k,[createHash('sha256').update(v).digest('hex'),v.length]]))
const stored=new Map(),requests=[]
const open=async()=>({get:k=>stored.get(k),put:(k,v)=>stored.set(k,v)})
let broken=false
globalThis.fetch=async url=>{
 const u=new URL(url)
 assert.match(u.search,/^\?v=[0-9a-f]{16}$/)
 const key=u.pathname.split('/').at(-1)
 requests.push(key)
 return new Response(broken?'oops':source[key])
}
async function visit(store=open){
 const files=campusFiles(manifest(),store)
 for(const [name,value] of Object.entries(source)){
  assert.equal(new TextDecoder().decode(await files.read(name)),value)
 }
 return files
}
assert.equal((await visit()).stats.written,2)
assert.deepEqual(requests.splice(0),Object.keys(source))
assert.equal((await visit()).stats.hits,2)
assert.equal(requests.length,0)
source['one.bin']='other'
assert.equal((await visit()).stats.changed,1)
assert.deepEqual(requests.splice(0),['one.bin'])
assert.equal(stored.size,2)
new Uint8Array(stored.values().next().value.bytes)[0]^=1
assert.equal((await visit()).stats.hits,1)
assert.deepEqual(requests.splice(0),['one.bin'])
assert.equal((await visit(async()=>{throw Error('blocked')})).stats.written,0)
assert.equal((await visit(async()=>({get:()=>null,put:()=>{throw Error('full')}}))).stats.written,0)
broken=true
source['one.bin']='changed'
await assert.rejects(visit(),/校园文件不完整/)
assert.equal(new TextDecoder().decode(stored.values().next().value.bytes),'other')
const offline=readFileSync('dist/offline/walk.html','utf8')
assert(!offline.includes('xiangzhong-campus-v1'))
const online=readFileSync('dist/web/walk.html','utf8')
assert(!online.includes('as="fetch"')&&!online.includes('首次载入约'))
assert(online.includes(readFileSync('src/web-release.txt','utf8').trim()))
assert(readFileSync('dist/web/index.html','utf8').includes('walk.html?v='))
console.log('Cold, warm, changed, corrupt, blocked, full, offline isolation and release stamp OK')
