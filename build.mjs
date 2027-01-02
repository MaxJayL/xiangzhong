// Build both editions directly from src/, campus/ and album/. No network requests.
import {build} from 'esbuild'
import {installAnalytics} from './src/analytics.mjs'
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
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
    define:{__DEV__:'false',__CAMPUS_FILES__:JSON.stringify(embedded?{}:manifest)},target:['chrome105','safari16.4','firefox116'],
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
const thumbs=jsonBlock('thumbs.json')
const walk=template('walk',{LOCATIONS:jsonBlock('locations.json'),THUMBS:'{}'})
writeFileSync(web+'campus/thumbs.json',thumbs)
// Version each file independently. Never preload unversioned binaries ahead of the cache.
const fingerprint=bytes=>createHash('sha256').update(bytes).digest('hex')
const manifest=Object.fromEntries([...assets,'thumbs.json'].map(name=>{
 const bytes=readFileSync(web+'campus/'+name)
 return [name,[fingerprint(bytes),bytes.length]]
}))
// Share previews are web-only. Keep the standalone offline files self-contained.
const previewPath='album/xiangzhong-share-2027.jpg'
const previewURL=new URL(previewPath,'https://maxjayl.github.io/xiangzhong/').href
writeFileSync(web+previewPath,readFileSync(previewPath))
function withPreview(html){
  const title=html.match(/<title>([^<]+)<\/title>/)[1]
  const description=html.match(/<meta name="description" content="([^"]+)"/)[1]
  const preview=`<meta property="og:type" content="website">
<meta property="og:site_name" content="重返香中">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${previewURL}">
<meta property="og:image:secure_url" content="${previewURL}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="400">
<meta property="og:image:height" content="400">
<meta property="og:image:alt" content="重返香中 · 香市中学校园鸟瞰">
<meta itemprop="image" content="${previewURL}">
<meta name="twitter:card" content="summary">
<meta name="twitter:image" content="${previewURL}">
<link rel="image_src" href="${previewURL}">
<link rel="apple-touch-icon" href="${previewURL}">
<link rel="icon" type="image/jpeg" href="${previewURL}">`
  // Some in-app browsers use the first image instead of Open Graph metadata.
  const firstImage=`<img src="${previewURL}" alt="" aria-hidden="true" width="400" height="400" style="position:fixed;left:-410px;top:0;pointer-events:none">`
  return html.replace('<style>',preview+'\n<style>').replace(/<body\b[^>]*>/,tag=>tag+'\n'+firstImage+'\n')
}
// Anonymous analytics are a web edition only. Offline builds remain self-contained.
// Vendored official Umami Cloud tracker: avoid dependency on the separate script domain.
const trackerBytes=readFileSync('src/vendor/umami.js')
const trackerDigest=createHash('sha256').update(trackerBytes).digest()
writeFileSync(web+'umami.js',trackerBytes)
const analytics={src:'./umami.js?v='+trackerDigest.toString('hex').slice(0,12),integrity:'sha256-'+trackerDigest.toString('base64'),websiteId:'4d9b1991-be79-4d52-91b5-5ed5f1c7d303',hostUrl:'https://gateway.umami.is'}
function withAnalytics(html,campus){
  const hostOrigin=new URL(analytics.hostUrl).origin
  const boot='<script>('+installAnalytics.toString()+')('+JSON.stringify(analytics)+','+campus+')</script>'
  return html.replace("connect-src 'self';", "connect-src 'self' "+hostOrigin+';').replace('</head>',()=>boot+'</head>')
}
const player=await bundle(false)
const stamp=src('web-release.txt').trim()
assert(/^04 PRE\.2 · 网页修订 \d+ · 更新于 \d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(stamp))
const release='<small class="webStamp">'+stamp+' 北京时间</small>'
const liveWalk=withAnalytics(withPreview(walk),true)
 .replace('player.js?v=04pre2c','player.js?v='+fingerprint(player).slice(0,16))
 .replace('<p id="startup"',release+'<p id="startup"')
const liveHome=withAnalytics(withPreview(home),false)
 .replace('再一起走一趟放学的路吧。</p>', '$&<small style="display:block;margin-top:8px;color:#ffdfb3;letter-spacing:.08em">2023届毕业校友制作</small>')
 .replaceAll('walk.html?v=04pre2c','walk.html?v='+fingerprint(liveWalk).slice(0,16))
 .replace('首次加载约 23 MB，请耐心等待','首次进入约 21 MB，再次进入优先读取本地资源')
 .replace('04 · PRE.2 &nbsp; / &nbsp; 校友自制',release)
writeFileSync(web+'index.html',crlf(liveHome))
writeFileSync(web+'walk.html',crlf(liveWalk))
writeFileSync(web+'player.js',player)

// File URLs cannot fetch sibling files consistently. Inline all images, data and JS.
const image=path=>'data:image/jpeg;base64,'+base64(path)
function inlineImages(html){
  return html.replace(/album\/\d+\.jpg/g,image)
}
const blocks=assets.map(f=>'<script type="application/octet-stream" id="embedded-'+f+'">'+base64('campus/'+f)+'</script>').join('')
const program=(await bundle(true)).replaceAll('</script','<\\/script')
const embedded=inlineImages(walk.replace('id="thumbs">{}</script>',()=>'id="thumbs">'+thumbs+'</script>')).replace('href="./#album"','href="index.html#album"')
  .replace('href="./"','href="index.html"')
  .replace(/<script src="player\.js[^"]*"><\/script>/,()=>blocks+'<script>'+program+'</script>')
assert(embedded.includes('id="embedded-scene.bin"') && !embedded.includes('src="player.js'))
writeFileSync(offline+'walk.html',crlf(embedded))
writeFileSync(offline+'index.html',crlf(inlineImages(home.replace('首次加载约 23 MB','离线纪念版'))))
console.log('Built dist/web and dist/offline')
