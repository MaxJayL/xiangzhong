// Build both editions directly from src/, campus/ and album/. No network requests.
import {build} from 'esbuild'
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))

const src = file => readFileSync('src/'+file,'utf8').replace(/\r\n/g,'\n')
const base64 = file => readFileSync(file).toString('base64')
const crlf = text => text.replace(/\r?\n/g,'\r\n')
const web = 'dist/web/', offline = 'dist/offline/'
for (const path of [web+'campus',web+'album',offline]) mkdirSync(path,{recursive:true})
const assets = readdirSync('campus').filter(f=>/^[\w-]+\.(bin|webp)$/.test(f)).sort()
const photos = readdirSync('album').filter(f=>/^\d+\.jpg$/.test(f))
for (const path of [...assets.map(f=>'campus/'+f),...photos.map(f=>'album/'+f)])
  writeFileSync(web+path,readFileSync(path))

// The same fireworks code runs on the landing page and in the game.
const fx = src('fireworks.mjs')
async function bundle(embedded){
  const result = await build({
    entryPoints:['src/app.mjs'],write:false,bundle:true,format:'iife',
    define:{__DEV__:'false'},target:['chrome105','safari16.4','firefox116'],
    minify:true,charset:'utf8',legalComments:'none',
    plugins:[{name:'campus-entry',setup(builder){
      builder.onLoad({filter:/[\\/]src[\\/]app\.mjs$/},()=>({
        contents:fx+'\n'+src('app.mjs'), loader:'js',resolveDir:fileURLToPath(new URL('./src/',import.meta.url))
      }))
      if(embedded) builder.onResolve({filter:/^\.\/load\.mjs$/},()=>({
        path:fileURLToPath(new URL('./src/load-offline.mjs',import.meta.url))
      }))
    }}]
  })
  return result.outputFiles[0].text
}
function jsonBlock(name){
  const code=src(name).trim()
  JSON.parse(code)
  return code.replace(/\n/g,'').replace(/</g,'\\u003c')
}
function template(page,slots){
  const text=src(page+'.html').replace('{{STYLE}}',()=>src(page+'.css'))
  return text.replace(/\{\{([A-Z_]+)\}\}/g,(_,key)=>{
    assert(Object.hasOwn(slots,key),'Unknown template slot '+key)
    return slots[key]
  })
}
const home=template('index',{FIREWORKS:fx,ALBUM_SCRIPT:src('album.js')})
const walk=template('walk',{LOCATIONS:jsonBlock('locations.json'),THUMBS:jsonBlock('thumbs.json')})
writeFileSync(web+'index.html',crlf(home))
writeFileSync(web+'walk.html',crlf(walk))
writeFileSync(web+'player.js',await bundle(false))

// File URLs cannot fetch sibling files consistently. Inline all images, data and JS.
const image=path=>'data:image/jpeg;base64,'+base64(path)
function inlineImages(html){
  return html.replace(/album\/\d+\.jpg/g,image)
}
const blocks=assets.map(f=>'<script type="application/octet-stream" id="embedded-'+f+'">'+base64('campus/'+f)+'</script>').join('')
const program=(await bundle(true)).replaceAll('</script','<\\/script')
const embedded=inlineImages(walk).replace('href="./#album"','href="index.html#album"')
  .replace('href="./"','href="index.html"')
  .replace(/<script src="player\.js[^"]*"><\/script>/,()=>blocks+'<script>'+program+'</script>')
assert(embedded.includes('id="embedded-scene.bin"') && !embedded.includes('src="player.js'))
writeFileSync(offline+'walk.html',crlf(embedded))
writeFileSync(offline+'index.html',crlf(inlineImages(home.replace('首次加载约 23 MB','离线纪念版'))))
console.log('Built dist/web and dist/offline')
