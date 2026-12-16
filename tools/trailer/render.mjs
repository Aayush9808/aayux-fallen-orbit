import { createServer } from 'vite'
import { chromium } from 'playwright'
import { createWriteStream } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import { randomBytes } from 'node:crypto'
const scratch='.work/film'
const preview=!process.argv.includes('--final')
const scenes=process.argv.filter(arg=>/^[a-z][a-z0-9]*$/.test(arg)).slice(0)
const height=preview?450:1080
const token=randomBytes(18).toString('hex')
const width=height*16/9
for(const sub of ['story','wide','feed','events'])await mkdir(scratch+'/'+sub,{recursive:true})
const server=await createServer({
  server:{hmr:false,watch:null,host:'127.0.0.1',port:38178,strictPort:true},
  plugins:[{name:'aayux-record',configureServer(s){
    s.middlewares.use('/export/'+token,async(req,res)=>{
      if(req.method!=='POST'||!/^\/(wide|feed|story)\/\d{4}\.jpg$/.test(req.url)||Number(req.headers['content-length'])>8500000){
        res.statusCode=400;res.end();return
      }
      try{await pipeline(req,createWriteStream(scratch+req.url))}
      catch{res.statusCode=500}
      res.end()
    })
  }}]
})
await server.listen()
let browser
try{
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
  const p=await browser.newPage({viewport:{width,height}})
  p.on('pageerror',err=>console.log(err.message))
  p.on('console',m=>{if(m.type()!=='debug')console.log(m.text().slice(0,320))})
  await p.goto('http://127.0.0.1:38178/tools/trailer/?mode='+(preview?'proof':'final'))
  await p.waitForFunction(()=>window.film,undefined,{timeout:45000})
  const reel=await p.evaluate(()=>window.film.reel)
  for(const [index,take] of reel.entries()){
    if(scenes.length&&!scenes.includes(take.id))continue
    console.log(take.id,take.start/30,take.frames,new Date().toISOString())
    const log=await p.evaluate(([i,token])=>window.film.capture(i,token),[index,token])
    if(!preview)await writeFile(scratch+'/events/'+take.id+'.json',JSON.stringify(log))
    console.log('  '+log.summary)
  }
  await writeFile(scratch+'/edit.json',JSON.stringify(reel,null,2))
}finally{await browser?.close();await server.close()}
