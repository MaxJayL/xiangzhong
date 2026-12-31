// Rebuild the game from source using only the locally bundled visual assets.
import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const web='dist/web/',offline='dist/offline/'
for(const d of [web+'campus',web+'album',offline])mkdirSync(d,{recursive:true})
const base=read('walk.html','utf8')
const home=read('index.html','utf8')
const begin=base.lastIndexOf('<script>'),end=base.lastIndexOf('</script>')
assert(begin>0&&end>begin)
const page=base.slice(0,begin),foot=base.slice(end+9)
async function bundle(local){
 const {outputFiles}=await build({
  entryPoints:['src/app.mjs'],write:false,define:{__DEV__:'false'},
  bundle:true,format:'iife',target:['chrome105','safari16.4','firefox116'],
  minify:true,charset:'utf8',legalComments:'none',
  plugins:local?[{name:'embedded-loader',setup(b){
    b.onResolve({filter:/^\.\/load\.mjs$/},()=>({path:fileURLToPath(new URL('./src/load-offline.mjs',import.meta.url))}))
  }}]:[]
 })
 return outputFiles[0].text
}
const program=(await bundle(true)).replace(/\r?\n/g,'\r\n')
write(offline+'walk.html',page+'<script>'+program.replaceAll('</script','<\\/script')+'</script>'+foot)
write(offline+'index.html',home)
const images=new Map()
for(const m of home.matchAll(/<button><img loading="lazy" alt="[^"]*" src="(data:image\/jpeg;base64,([^"]+))"/g)){
 const name='album/0'+(images.size+1)+'.jpg'
 images.set(m[1],name);write(web+name,Buffer.from(m[2],'base64'))
}
assert.equal(images.size,9,'Missing album images')
const external=(html)=>html.replace(/data:image\/jpeg;base64,[A-Za-z0-9+/=]+/g,m=>images.get(m)||m)
const assets=new Set()
const html=page.replace(/<script type="application\/octet-stream" id="embedded-([\w-]+\.(?:bin|webp))">([a-zA-Z0-9+=/]+)<\/script>/g,(_,name,data)=>{
 assets.add(name);write(web+'campus/'+name,Buffer.from(data,'base64'))
 return ''
})
assert.equal(assets.size,51,'Missing campus assets')
write(web+'index.html',external(home).replace('离线纪念版，请耐心等待','首次加载约 23 MB，请耐心等待'))
write(web+'walk.html',external(html).replace('href="index.html#album"','href="./#album"').replace('href="index.html"','href="./"')+'<script src="player.js?v=27fine"></script>'+foot)
write(web+'player.js',await bundle(false))
console.log('Built dist/offline and dist/web')
