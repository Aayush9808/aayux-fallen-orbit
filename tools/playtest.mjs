import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling']})
const errors=[]
const page=await browser.newPage({viewport:{width:1366,height:768}})
page.on('pageerror',error=>{errors.push(error);console.log(error)})
page.on('console',m=>{
  if(m.type()==='error'||m.text().includes('INVALID_')){errors.push(m.text());if(errors.length<4)console.error(m.text().slice(0,1000))}
})
await fs.mkdir('.work',{recursive:true})
const snap=async name=>page.screenshot({path:'.work/test-'+name+'.jpg',quality:94})
const click=async action=>page.locator('button[data-do="'+action+'"]').first().click({timeout:4500})
const key=(k)=>page.keyboard.press(k)
const check=async(condition,timeout=6000)=>page.waitForFunction(condition,undefined,{timeout})
const info=async()=>console.log(await page.evaluate(()=>{
  const {mode,game:g,fps,input}=window.aayux
  return [mode,Math.round(fps),input.locked,...g.p.pos.toArray().map(n=>+n.toFixed(2)),g.story.prompt?.id,g.story.active()?.goal,g.p.hp,g.p.shield,g.stats.kills,...g.combat.living('tutorial').map(e=>[e.hp,e.brain,e.pos.toArray().map(n=>+n.toFixed(2))])]
}))
try {
 await page.goto('http://127.0.0.1:38176')
 assert.equal(await page.title(),'AAYUX: Fallen Orbit')
 assert.equal(await page.locator('meta[name="author"]').getAttribute('content'),'Aayush Kumar Shrivastav')
 assert.equal(await page.locator('.brand .wordmark').getAttribute('aria-label'),'AAYUX')
 await click('credits')
 assert.match(await page.locator('.dialog').innerText(),/Created by Aayush Kumar Shrivastav/)
 await click('back')
 await click('new')
 await check(()=>window.aayux.mode==='intro',15000)
 await key('Space')
 await check(()=>window.aayux.mode==='play')
 await page.waitForTimeout(500)
 await info()
 await snap('start')
 // Drive via browser keyboard events. Only steer the mouse, without moving objects.
 await page.evaluate(()=>{
   const steer=()=>{
     const app=window.aayux,g=app.game,p=g.p,world=g.world
     if(window.stopPilot)return
     window.requestAnimationFrame(steer)
     if(app.mode!=='play')return
     const press=(key,down)=>{
       if(down!==app.input.held.has(key))document.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:key,key,bubbles:true}))
     }
     const fight=g.has('distress')&&!g.has('secure')
     const track=fight?g.combat.living('tutorial').sort((a,b)=>b.visible-a.visible||p.pos.distanceTo(a.pos)-p.pos.distanceTo(b.pos))[0]?.pos:
       g.has('secure')?g.story.actor('iona').pose.pos:world.byId.get('distress').pos
     if(!track)return
     const range=p.pos.distanceTo(track)
     const move=!fight&&range>2.3
     const turn=(target,from)=>{
       const diff=target-from
       return Math.atan2(Math.sin(diff),Math.cos(diff))
     }
     const from=fight?g.camera.pos:p.pos
     const yaw=Math.atan2(track.x-from.x,from.z-track.z)
     const limit=(v,m)=>Math.max(-m,Math.min(m,v))
     const pitch=fight?Math.atan2(track.y-from.y,Math.hypot(track.x-from.x,track.z-from.z)):-.168
     const mx=limit(turn(yaw,p.yaw),.117)/.00225
     const my=limit(p.pitch-pitch,.097)/.00225
     document.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:mx,movementY:my}))
     press('KeyW',move)
     press('ShiftLeft',move&&range>6)
     press('KeyK',!!fight)
   }
   steer()
 })
 await check(()=>window.aayux.game.story.prompt?.id==='distress',13800)
 await snap('beacon')
 await info()
 await key('e')
 await page.waitForTimeout(940)
 await info()
 await snap('fight')
 await key('q')
 await check(()=>window.aayux.game.has('secure'),19000)
 await info()
 await snap('clear')
 await key('Escape')
 await check(()=>window.aayux.mode==='pause')
 await page.evaluate(()=>window.stopPilot=true)
 await click('title-save')
 await check(()=>window.aayux.mode==='title')
 await page.reload()
 await check(()=>!!document.querySelector('[data-do=continue]'))
 await click('continue')
 await check(()=>window.aayux.mode==='play',15000)
 await info()
 assert.ok(await page.evaluate(()=>window.aayux.game.has('secure')))
 await key('m');await check(()=>window.aayux.mode==='map')
 await snap('map')
 await click('journal')
 await snap('journal')
 await click('gear')
 await snap('gear')
 await key('Escape')
 await check(()=>window.aayux.mode==='play')
 await key('p')
 await check(()=>window.aayux.mode==='photo')
 const before=await page.evaluate(()=>window.aayux.photo.yaw)
 await page.mouse.move(470,372)
 await page.mouse.down()
 await page.mouse.move(687,308,{steps:5})
 await page.mouse.up()
 assert.notEqual(await page.evaluate(()=>window.aayux.photo.yaw),before)
 const photo=page.waitForEvent('download',{timeout:6500})
 await click('shutter')
 const download=await photo
 assert.match(download.suggestedFilename(),/^AAYUX-[0-9]+\.png$/)
 await download.saveAs('.work/captured.png')
 await key('Escape')
 await check(()=>window.aayux.mode==='play')
 assert.equal(errors.length,0)
 console.log('Opening, combat, save, reload, panels, and photo passed.')
}catch(e){
 await snap('failed')
 await info().catch(()=>{})
 console.log('errors:',errors.length)
 throw e
}finally{await browser.close()}
