import {chromium} from 'playwright'
import fs from 'node:fs/promises'
const args=process.argv.slice(2)
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling']})
try{
 const p=await browser.newPage({viewport:{width:parseInt(process.env.W||'1420'),height:parseInt(process.env.H||'800')}})
 p.on('console',m=>{if(m.type()!=='debug')console.log(m.type(),m.text().slice(0,2000))})
 p.on('pageerror',e=>console.log('ERROR',e))
 await p.goto('http://127.0.0.1:38176/lab.html')
 await p.waitForFunction(()=>window.ready,undefined,{timeout:15000})
 for(const raw of args.length?args:['base']){
   if(raw==='speed'){
     console.log(await p.evaluate(async()=>{
       const t=performance.now()
       let stamps=[]
       for(let i=0;i<130;i++){
         await new Promise(requestAnimationFrame)
         stamps.push(performance.now())
         window.view(8,71,685,i*.004-.26,-.12,3+i*.03)
       }
       const dt=stamps.map((a,i)=>a-stamps[i-1]).slice(20).sort((a,b)=>a-b)
       return {avg:dt.reduce((a,b)=>a+b,0)/dt.length,mid:dt[55],p90:dt[99],min:dt[0],max:dt[109],fps:110000/(stamps[129]-stamps[19])}
     }))
     continue
   }
   const [name,coords]=raw.split(':')
   const info=await p.evaluate(params=>{
     for(let i=0;i<5;i++)window.view(...params)
     const pipe=window.pipe
     return [pipe.width,pipe.height,pipe.renderer.info.render,pipe.renderer.info.memory,pipe.renderer.getContext().getError()]
   },coords?coords.split(',').map(Number):[])
   console.log(name,info)
   await p.waitForTimeout(120)
   await p.screenshot({path:'.work/'+name+'.jpg',quality:95})
 }
}finally{await browser.close()}
