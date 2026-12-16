const {app,BrowserWindow,session,Menu,dialog} = require('electron')
const {join} = require('node:path')
const {mkdtempSync} = require('node:fs')
const {tmpdir} = require('node:os')
const {pathToFileURL}=require('node:url')
const check = process.argv.includes('--smoke-test')
const gamePage = pathToFileURL(join(__dirname,'Game.html')).href
app.setName('AAYUX')
app.setAppUserModelId('io.github.aayush9808.aayux-fallen-orbit')
if(check){
  app.setPath('userData',mkdtempSync(join(tmpdir(),'aayux-smoke-')))
  if(process.platform==='darwin')app.dock.hide()
}
let win
async function verify(){
  const result=await win.webContents.executeJavaScript(`(async()=>{
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
    const until=async selector=>{
      for(let i=0;i<420;i++){
        const target=document.querySelector(selector)
        if(target)return target
        await wait(75)
      }
      throw new Error('Timeout waiting for '+selector)
    }
    const press=(code,type='keydown')=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true}))
    const tap=code=>{press(code);press(code,'keyup')}
    const button=async id=>(await until('[data-do="'+id+'"]')).click()
    if(document.title!=='AAYUX: Fallen Orbit')throw new Error('Unexpected title')
    await button('credits')
    if(!document.body.innerText.includes('Aayush Kumar Shrivastav'))throw new Error('Credits missing')
    await button('back')
    await button('new')
    await until('.skip')
    tap('Space')
    const canvas=await until('#scene.live')
    press('KeyW')
    let visible=0
    for(let k=0;k<80;k++){
      await new Promise(requestAnimationFrame)
      if(k%6!==0)continue
      const gl=canvas.getContext('webgl2')
      const px=new Uint8Array(256)
      gl.readPixels(gl.drawingBufferWidth/2|0,gl.drawingBufferHeight/2|0,8,8,gl.RGBA,gl.UNSIGNED_BYTE,px)
      if(gl.getError())throw new Error('WebGL error')
      if(px.some((v,i)=>i%4!==3&&v>15))visible++
    }
    press('KeyW','keyup')
    tap('Escape')
    await until('[data-do="resume"]')
    const record=JSON.parse(localStorage.getItem('aayux.fallen-orbit.save.1'))
    if(record.pos[2]>=679||visible<2)throw new Error('Movement or frame read failed')
    await button('title-save')
    await button('continue')
    await until('#scene.live')
    tap('KeyM')
    await until('#map-canvas')
    return {title:document.title,z:record.pos[2],visible,passed:true}
  })()`,true)
  console.log(JSON.stringify(result))
  app.exit(0)
}
async function start(){
  if(!check&&!app.requestSingleInstanceLock()){app.quit();return}
  app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}})
  await app.whenReady()
  Menu.setApplicationMenu(null)
  const active=session.defaultSession
  active.setPermissionRequestHandler((contents,permission,allow)=>allow(contents?.getURL()===gamePage&&['pointerLock','fullscreen'].includes(permission)))
  active.setPermissionCheckHandler((contents,permission)=>contents?.getURL()===gamePage&&['pointerLock','fullscreen'].includes(permission))
  active.on('will-download',(_ev,item)=>{
    if(!/^AAYUX-[\w-]+\.(json|png)$/.test(item.getFilename())){item.cancel();return}
    item.setSaveDialogOptions({title:'Save AAYUX file',defaultPath:join(app.getPath('downloads'),item.getFilename())})
  })
  win=new BrowserWindow({
    title:'AAYUX: Fallen Orbit',width:check?1152:1440,height:check?674:840,
    minWidth:850,minHeight:540,backgroundColor:'#071419',show:false,
    autoHideMenuBar:true,webPreferences:{
      nodeIntegration:false,contextIsolation:true,sandbox:true,backgroundThrottling:!check,
      devTools:check,webSecurity:true,spellcheck:false,enableWebSQL:false
    }
  })
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  win.webContents.on('will-navigate',(e,url)=>{if(url!==gamePage)e.preventDefault()})
  win.webContents.on('before-input-event',(e,input)=>{
    if(input.type==='keyDown'&&input.key==='F11'&&!input.isAutoRepeat){
      e.preventDefault();win.setFullScreen(!win.isFullScreen())
    }
  })
  win.webContents.on('render-process-gone',(_e,details)=>{
    if(check){console.error(details.reason);app.exit(1);return}
    dialog.showErrorBox('AAYUX: Fallen Orbit','The graphics process closed. Reopen the game to continue from your last save.')
    app.quit()
  })
  if(!check)win.once('ready-to-show',()=>{win.show();win.focus()})
  await win.loadURL(gamePage)
  if(check)await verify()
}
if(check)setTimeout(()=>{console.error('Test timed out');app.exit(1)},60000)
app.on('window-all-closed',()=>app.quit())
start().catch(error=>{console.error(error);app.exit(1)})
