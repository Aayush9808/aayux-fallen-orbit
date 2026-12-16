import { readFile, writeFile, rename } from 'node:fs/promises'
const load = file => readFile(file,'utf8')
let html=await load('dist/index.html')
for (const tag of html.matchAll(/<script[^>]+src="(.+?)".*?><\/script>|<link rel="stylesheet"[^>]+href="(.+?)".*?>/g)) {
  const path=tag[1]||tag[2]
  const contents=await load('dist/'+path)
  html=html.replace(tag[0],()=>tag[1]?'<script type="module">'+contents.replace(/<\/script/gi,'<\\/script')+'</script>':'<style>'+contents+'</style>')
}
const icon=html.match(/<link rel="icon"[^>]*href="([^"]+)"/)?.[1]
if(icon&&!icon.startsWith('data:')){
  const svg=await load('dist/'+icon)
  html=html.replace(icon,'data:image/svg+xml,'+encodeURIComponent(svg))
}
await writeFile('.aayux-stage.html',html)
await rename('.aayux-stage.html','Play AAYUX.html')
console.log('Packed standalone game ('+(Buffer.byteLength(html)/1048576).toFixed(1)+' MiB)')
