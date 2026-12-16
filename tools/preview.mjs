import { chromium } from 'playwright'
import {pathToFileURL} from 'node:url'
const b=await chromium.launch({headless:true,channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const p=await b.newPage({viewport:{width:+process.env.W||1536,height:+process.env.H||864}})
 const logs=[]
 p.on('pageerror',e=>console.error(e))
 p.on('console',m=>{if(!['debug','info'].includes(m.type())&&logs.length<12){logs.push(m.text());console.log(m.type(),m.text().slice(0,1250))}})
 await p.goto(process.env.FILE?pathToFileURL('Play AAYUX.html').href:'http://127.0.0.1:38176/')
 await p.waitForTimeout(1420)
 for(const a of process.argv.slice(2)){
    if(a[0]==='#')await p.locator('[data-do="'+a.slice(1)+'"]').first().click({timeout:4500})
    else if(a[0]==='!')await p.keyboard.press(a.slice(1))
    else if(a[0]==='+')await p.keyboard.down(a.slice(1))
    else if(a[0]==='-')await p.keyboard.up(a.slice(1))
    else if(a[0]==='?')console.log(await p.evaluate(a.slice(1)))
    else if(a[0]==='@')await p.waitForTimeout(+a.slice(1))
    else if(a[0]===':')await p.waitForSelector(a.slice(1),{timeout:18000})
    else if(a[0]==='='){const [w,h]=a.slice(1).split('x').map(Number);await p.setViewportSize({width:w,height:h})}
    else {
      await p.waitForTimeout(300)
      await p.screenshot({path:'.work/'+a+'.jpg',quality:95})
    }
 }
}finally{await b.close()}
