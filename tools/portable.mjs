import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
  const p=await b.newPage({viewport:{width:1344,height:776}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const click=async name=>p.locator('[data-do="'+name+'"]').first().click({timeout:6000})
  const key=k=>p.keyboard.press(k)
  const info=async()=>p.evaluate(()=>JSON.parse(localStorage.getItem('aayux.fallen-orbit.save.1')))
  await p.goto('http://127.0.0.1:38177/')
  await click('new')
  await p.waitForSelector('#cinematic .skip',{timeout:24000})
  await key('Space')
  await p.keyboard.down('w')
  await p.waitForTimeout(1500)
  await p.keyboard.up('w')
  await key('Escape')
  await click('settings')
  const dl=p.waitForEvent('download')
  await click('export')
  const file=await dl
  assert.match(file.suggestedFilename(),/AAYUX-.+\.json$/)
  const data=await readFile(await file.path())
  const original=JSON.parse(data.toString())
  assert.ok(original.pos[2]<677)
  // Prove that a previous project prefix is migrated on the same origin.
  await p.addInitScript(prefix=>{
    if(location.protocol!=='http:')return
    const key='aayux.fallen-orbit.save.1'
    localStorage.setItem(prefix+key.slice(5),localStorage.getItem(key))
    localStorage.removeItem(key)
    localStorage.removeItem('aayux.fallen-orbit.prefs.1')
    localStorage.setItem(prefix+'.fallen-orbit.prefs.1',JSON.stringify({master:.35}))
  },process.env.OLD_NAMESPACE||'early')
  await p.reload()
  await p.waitForSelector('[data-do=continue]')
  assert.equal((await info()).pos[2],original.pos[2])
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('aayux.fallen-orbit.prefs.1')).master),.35)
  await p.goto(pathToFileURL('Play AAYUX.html').href)
  assert.equal(await info(),null)
  await click('settings')
  const apply=async buffer=>{
    const choose=p.waitForEvent('filechooser')
    await click('import')
    await (await choose).setFiles({name:'expedition.json',mimeType:'application/json',buffer})
    await p.waitForTimeout(240)
  }
  await apply(Buffer.from('{"version":1}'))
  assert.equal(await p.locator('[data-do="load-import"]').count(),0)
  await apply(data)
  await click('load-import')
  await p.waitForSelector('#scene.live',{timeout:23000})
  await p.waitForTimeout(490)
  await key('Escape')
  const restored=await info()
  assert.equal(original.pos[2],restored.pos[2])
  assert.equal(original.checkpoint,restored.checkpoint)
  assert.ok(original.playtime<=restored.playtime)
  console.log('Local URL → exported save → offline file',original.pos,restored.pos)
  assert.deepEqual(errors,[])
}finally{await b.close()}
