import {addCloseHandler,desktop,exportFile,writeEntry} from './core/platform'
import { Game } from './game/game'
import { BACKUP_KEY,Storage,parseSave,type Signal,type Dialogue,type Save,type MissionId,type Upgrade } from './game/profile'
import { Input,neutral,type Command } from './core/input'
import { Sound } from './core/sound'
import { readSettings,defaults,SETTINGS_KEY,type Settings } from './render/settings'
import { WorldView,frame,type Lens } from './render/world'
import { Hud } from './ui/hud'
import { Chart,mapMarkup } from './ui/map'
import { title,loadScreen,intro } from './ui/title'
import { framePanel,pause,preferences,journal,gear,guide,credits,modal,dialogue,choice,ending,tuning,photoUI,tabs,type Screen } from './ui/panels'
import { action,btn,keys,icon,keycap,mark } from './ui/icons'
import { LOGS } from './world/settlements'
import { site,type SiteId } from './world/atlas'
import { vec,wrap,damp,clamp,min,max,sin,cos,PI,TAU,smooth,dist,forward,bearing,mix,DEG,type V3 } from './core/math'
import { positionCamera } from './game/motion'

const id=(name:string)=>document.getElementById(name)!
const inGame=(mode:Screen)=>['play','intro','dialogue','photo'].includes(mode)
const button=(e:Event)=>(e.target as HTMLElement)?.closest<HTMLButtonElement>('button[data-do]')
const mobile=matchMedia('(pointer: coarse)').matches

export class App{
  mode:Screen='title'
  settings=readSettings()
  storage=new Storage()
  sound=new Sound(this.settings)
  canvas=id('scene') as HTMLCanvasElement
  ui=id('ui')
  cinema=id('cinematic')
  transition=id('transition')
  hud=new Hud()
  chart=new Chart()
  view?:WorldView
  game?:Game
  private pendingSave?:Save
  input:Input
  previous:Screen='title'
  backMode:Screen='title'
  activeMenu=0
  elapsed=0
  real=0
  fps=60
  last=0
  accumulator=0
  selected=''
  arg=''
  talk?:Dialogue
  line=0
  dials=[1,2,3]
  dial=0
  lastVolume=.72
  loading=false
  error=false
  controlsLocked=false
  private noticeTimeout=0
  private prefsChanged=false
  private startTriggered=false
  private photo={yaw:0,pitch:0,dist:4.1,fov:55,exposure:1,hidden:false,dragging:false,x:0,y:0}
  constructor(){
    this.input=new Input(this.canvas,()=>this.mode==='play',code=>this.key(code),()=>this.set('pause'))
    this.ui.addEventListener('click',e=>{
      const b=button(e)
      if(!b||b.disabled)return
      const name=b.dataset.do!
      this.sound.enable()
      if(name!=='mute')this.sound.sound(name==='back'?'back':'ui')
      this.act(name)
    })
    this.ui.addEventListener('pointerover',e=>{
      const b=button(e)
      if(!b||b.disabled||b.contains((e as PointerEvent).relatedTarget as Node))return
      if(this.mode==='title'&&b.classList.contains('menu-option'))this.highlight(b)
      this.sound.sound('tick',undefined,.89,.63)
    })
    this.ui.addEventListener('focusin',e=>{
      const b=button(e)
      if(b?.classList.contains('menu-option'))this.highlight(b)
    })
    this.ui.addEventListener('input',e=>this.preference(e.target as HTMLInputElement|HTMLSelectElement))
    this.ui.addEventListener('change',()=>this.savePrefs())
    this.canvas.addEventListener('pointerdown',e=>{
      this.sound.enable()
      if(this.mode==='intro'){this.skip();return}
      if(this.mode==='photo'){
        this.photo.dragging=true;this.photo.x=e.clientX;this.photo.y=e.clientY
        this.canvas.setPointerCapture(e.pointerId)
      }
    })
    this.canvas.addEventListener('pointermove',e=>{
      if(this.mode!=='photo'||!this.photo.dragging)return
      this.photo.yaw+=(e.clientX-this.photo.x)*.006
      this.photo.pitch=clamp(this.photo.pitch+(e.clientY-this.photo.y)*.004,-1.42,1.26)
      this.photo.x=e.clientX;this.photo.y=e.clientY
    })
    this.canvas.addEventListener('pointerup',()=>this.photo.dragging=false)
    this.canvas.addEventListener('wheel',e=>{
      if(this.mode!=='photo')return
      this.photo.dist=clamp(this.photo.dist+e.deltaY*.008,.739,16)
      this.photo.fov=clamp(this.photo.fov+e.deltaY*.023,23,84)
      this.paintPhoto()
    },{passive:true})
    window.addEventListener('resize',()=>this.resize())
    window.addEventListener('blur',()=>{
      if(this.mode==='play')this.set('pause')
    })
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){
        if(this.mode==='play')this.set('pause')
        this.persist()
        if(this.sound.ctx)void this.sound.ctx.suspend()
      }else if(this.sound.ctx)void this.sound.ctx.resume()
    })
    const saveAll=()=>{this.persist();this.savePrefs()}
    addCloseHandler(saveAll)
    window.addEventListener('pagehide',saveAll)
    window.addEventListener('aayux-storage-error',()=>this.message('Couldn’t save to this Mac. Export a backup from Settings.'))
    document.addEventListener('fullscreenchange',()=>{
      const control=this.ui.querySelector('.quick [data-do=full]')
      if(control)control.innerHTML=icon(document.fullscreenElement?'small':'full')
      this.resize()
    })
    this.canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault();this.persist()
      this.fail('The graphics device stopped responding. Reload the expedition to restore the last local save.')
    })
  }
  start(){
    this.set('title')
    requestAnimationFrame(this.loop)
  }
  resize(){
    this.view?.pipe?.resize()
    this.hud.resize()
    if(this.mode==='map')this.chart.resize()
    if(this.game&&this.view&&!inGame(this.mode)&&!this.loading&&!this.error)this.view.draw(this.game,this.game.camera,0)
  }
  highlight(el:HTMLElement){
    const menus=this.ui.querySelectorAll<HTMLElement>('.menu-option')
    menus.forEach((o,i)=>{o.classList.toggle('selected',o===el);if(o===el)this.activeMenu=i})
  }
  private buttons(){
    return [...this.ui.querySelectorAll<HTMLElement>('button:not(:disabled),input,select')].filter(b=>b.getBoundingClientRect().width>0)
  }
  key(code:string){
    if(this.loading||this.mode==='loading')return
    this.sound.enable()
    const g=this.game
    if(this.mode==='play'){
      if(code==='Escape'){this.set('pause');return}
      if(code==='KeyM')this.set('map')
      if(code==='KeyJ'||code==='Tab')this.set('journal')
      if(code==='KeyG'||code==='KeyI')this.set('gear')
      if(code==='KeyP')this.set('photo')
      return
    }
    if(this.mode==='intro'){
      if(['Space','Enter','Escape','KeyE'].includes(code))this.skip()
      return
    }
    if(code==='Escape'){
      this.back();return
    }
    if(this.mode==='photo'){
      if(code==='KeyP')this.resume()
      if(code==='KeyH')this.act('clean')
      if(code==='Enter'||code==='Space')this.act('shutter')
      if(code==='BracketRight'||code==='BracketLeft'){
        this.photo.exposure=clamp(this.photo.exposure+(code==='BracketRight'?.1:-.1),.4,2.1);this.paintPhoto()
      }
      return
    }
    if(this.mode==='dialogue'&&['KeyE','Enter','Space'].includes(code)){this.act('next-line');return}
    if(this.mode==='echo'&&['KeyE','Enter','Space'].includes(code)){this.resume();return}
    if(this.mode==='tuning'){
      if(code==='ArrowUp'||code==='ArrowDown'){this.dial=(this.dial+(code==='ArrowDown'?1:2))%3;this.showTune();return}
      if(code==='ArrowLeft'||code==='ArrowRight'){this.act((code==='ArrowLeft'?'dec-':'inc-')+this.dial);return}
      if(['KeyE','Enter','Space'].includes(code)){this.act('sync');return}
    }
    if(g&&(['pause',...tabs] as Screen[]).includes(this.mode)){
      const shortcut:Record<string,Screen>={KeyM:'map',KeyJ:'journal',KeyG:'gear',KeyP:'photo',KeyI:'gear',Tab:'journal'}
      if(shortcut[code]&&(!['Tab'].includes(code)||this.input.usePad)){
        if(shortcut[code]===this.mode)this.resume()
        else this.set(shortcut[code])
        return
      }
      if(code==='BracketLeft'||code==='BracketRight'){
        this.set(tabs[(tabs.indexOf(this.mode as typeof tabs[number])+(code==='BracketRight'?1:4))%5]);return
      }
    }
    if(this.mode==='title'){
      const list=[...this.ui.querySelectorAll<HTMLButtonElement>('.menu-option')]
      if(code==='ArrowUp'||code==='ArrowDown'){
        const b=list[(this.activeMenu+list.length+(code==='ArrowDown'?1:-1))%list.length]
        this.highlight(b)
        if(!this.input.usePad)(document.activeElement as HTMLElement)?.blur()
        this.sound.sound('tick')
      }else if(code==='Enter'||code==='Space'){
        list[this.activeMenu]?.click()
      }
      return
    }
    const opts=this.buttons(),current=document.activeElement as HTMLElement
    let i=opts.indexOf(current)
    if(code==='Enter'||code==='Space'){
      if(i>=0)opts[i].click()
      else if(this.mode==='pause')this.resume()
      else if(this.mode==='death')this.act('respawn')
      else this.ui.querySelector<HTMLButtonElement>('.primary:not(:disabled)')?.click()
    }else if(['ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(code)&&opts.length){
      i=i<0?0:(i+(code==='ArrowDown'||code==='ArrowRight'?1:-1)+opts.length)%opts.length
      opts[i].focus();this.sound.sound('tick')
    }
  }
  act(name:string){
    const g=this.game
    if(this.loading&&name!=='reload')return
    if(name==='full'){this.fullscreen();return}
    if(name==='reload'){location.reload();return}
    if(name==='mute'){
      if(this.settings.master){this.lastVolume=this.settings.master;this.settings.master=0}else this.settings.master=this.lastVolume
      this.sound.updateLevels();this.savePrefs()
      const mute=this.ui.querySelector('button[data-do=mute]')!
      mute.innerHTML=icon(this.settings.master?'audio':'mute')
      mute.setAttribute('aria-label',this.settings.master?'Mute':'Unmute');mute.setAttribute('title',this.settings.master?'Mute':'Unmute')
      return
    }
    if(name==='back'){this.back();return}
    if(name==='continue'){void this.launch(this.storage.read());return}
    if(name==='new'){
      if(this.storage.read())this.set('confirm','new')
      else void this.launch()
      return
    }
    if(name==='new-confirm'){
      const data=this.storage.read()
      if(data)this.storage.write(data,BACKUP_KEY)
      void this.launch();return
    }
    if(name==='export'){
      const data=g?.save()??this.storage.read()
      if(!data)return
      this.download(new Blob([JSON.stringify(data)],{type:'application/json'}),'AAYUX-'+data.checkpoint+'-'+Date.now()+'.json')
      return
    }
    if(name==='import'){
      const file=document.createElement('input')
      file.type='file';file.accept='.json,application/json'
      file.onchange=async()=>{
        const chosen=file.files?.[0]
        if(!chosen)return
        try{
          const save=chosen.size<=1024*1024&&parseSave(await chosen.text())
          if(this.mode!=='settings')return
          if(!save){this.message('This file isn’t a valid AAYUX save.');return}
          this.pendingSave=save
          this.set('confirm','import')
        }catch{this.message('Couldn’t open the save file.')}
      }
      file.click()
      return
    }
    if(name==='load-import'&&this.pendingSave){
      const old=g?.save()??this.storage.read()
      if(old)this.storage.write(old,BACKUP_KEY)
      const data=this.pendingSave
      this.pendingSave=undefined
      void this.launch(data)
      return
    }
    if(name==='restore'){
      const data=this.storage.read(BACKUP_KEY),old=this.storage.read()
      if(old)this.storage.write(old,BACKUP_KEY)
      if(data)void this.launch(data)
      return
    }
    if(name==='title-save'){
      this.persist();this.game=undefined;this.view?.effects.reset()
      this.set('title');return
    }
    if(name==='defaults'){
      Object.assign(this.settings,defaults);this.sound.updateLevels();this.savePrefs()
      this.set('settings');return
    }
    if(name==='resume'){this.resume();return}
    if((['settings','guide','credits','map','journal','gear','photo','pause'] as string[]).includes(name)){
      this.set(name as Screen);return
    }
    if(!g)return
    if(name==='checkpoint'){this.set('confirm','checkpoint');return}
    if(name==='respawn'){g.respawn();this.view?.effects.reset();this.hud.reset();this.drain();this.resume();this.persist();return}
    if(name==='next-line'&&this.talk){
      if(++this.line<this.talk.text.length){
        this.ui.innerHTML=dialogue(this.talk,this.line)
      }else{
        const action=this.talk.action
        this.talk=undefined
        if(action)g.story.act(action)
        this.drain()
        if(this.mode==='dialogue')this.resume()
      }
      return
    }
    if(name==='shutter'){this.capture();return}
    if(name==='clean'){this.photo.hidden=!this.photo.hidden;this.paintPhoto();return}
    if(name.startsWith('view-')){
      const prev=this.ui.querySelector('.journal-list')?.scrollTop??0
      this.selected=name.slice(5)
      this.drawPanel('journal')
      this.ui.querySelector('.journal-list')!.scrollTop=prev;return
    }
    if(name.startsWith('track-')){
      g.tracked=name.slice(6) as MissionId;g.dirty=true
      this.resume();return
    }
    if(name.startsWith('buy-')){
      const old=this.ui.querySelector('.workshop')?.scrollTop??0
      g.upgrade(name.slice(4) as Upgrade)
      this.drawPanel('gear')
      this.ui.querySelector('.workshop')!.scrollTop=old
      this.drain();this.persist();return
    }
    if(name.startsWith('travel-')){
      if(g.relocate(name.slice(7) as SiteId)){
        this.view?.effects.reset();this.hud.reset();this.drain();this.resume();this.persist()
      }
      return
    }
    if(this.mode==='map'){this.chart.handle(name);this.drain();return}
    if(this.mode==='tuning'){
      if(name==='sync'){
        if(g.story.tuned(this.arg,this.dials)){this.resume();this.drain();this.persist()}else this.sound.sound('back')
        return
      }
      const [type,a,b]=name.split('-')
      if(['inc','dec','dial'].includes(type)){
        this.dial=Number(a)
        const i=this.dial
        this.dials[i]=type==='dial'?Number(b):((this.dials[i]+(type==='inc'?0:4))%6)+1
        this.sound.sound('chime',undefined,.54+this.dials[i]*.136,.84)
        this.showTune()
      }
      return
    }
    if(name==='ending-lift'||name==='ending-silence'){
      g.story.end(name==='ending-lift'?'lift':'silence')
      this.drain();this.persist();return
    }
  }
  back(){
    if(this.mode==='title'||this.mode==='loading'||this.mode==='death'||this.mode==='error')return
    this.sound.sound('back')
    if(this.mode==='confirm'&&this.arg==='import'){this.pendingSave=undefined;this.set('settings');return}
    if(!this.game){this.set('title');return}
    if(this.mode==='confirm'){this.set('pause');return}
    this.resume()
  }
  resume(){
    if(this.game&&!this.game.dead)this.set('play')
  }
  preference(input:HTMLInputElement|HTMLSelectElement){
    const key=input.dataset.pref as keyof Settings
    if(!key)return
    const value=input.type==='checkbox'?(input as HTMLInputElement).checked:input.type==='range'?Number(input.value):input.value
    Object.assign(this.settings,{[key]:value})
    if(input.type==='range'){
      const out=input.parentElement?.querySelector('output')
      const units=input.dataset.unit
      if(out)out.value=units==='%'?Math.round(Number(value)*100)+'%':units==='°'?value+'°':Number(value).toFixed(2)+'×'
    }
    this.sound.updateLevels();this.prefsChanged=true
  }
  savePrefs(){
    try{writeEntry(SETTINGS_KEY,JSON.stringify(this.settings))}catch{}
    this.prefsChanged=false
  }
  persist(){
    if(this.game&&!this.game.dead&&!this.loading){
      if(!this.storage.write(this.game.save()))this.message('Storage unavailable. Progress lasts until this window closes.')
    }
  }
  async fullscreen(){
    if(desktop){desktop.postMessage({op:'fullscreen'});return}
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
      else this.message('Use the browser’s full screen control.')
    }catch{this.message('Use the browser’s full screen control.')}
  }
  message(text:string){
    window.clearTimeout(this.noticeTimeout)
    id('messages').textContent=text;this.noticeTimeout=window.setTimeout(()=>id('messages').textContent='',3100)
  }
  fail(msg:string){
    this.loading=false;this.mode='error';this.error=true;this.input.release();this.hud.show(false)
    this.cinema.innerHTML=''
    this.ui.innerHTML=modal('Graphics system','Unable to start',msg,action('reload','Reload','back'))
  }
  set(mode:Screen,arg=''){
    const g=this.game
    if(this.prefsChanged)this.savePrefs()
    this.previous=this.mode;this.mode=mode;this.elapsed=0;this.accumulator=0;this.arg=arg
    this.cinema.innerHTML=''
    this.hud.show(mode==='play')
    this.canvas.classList.toggle('live',mode==='play')
    this.canvas.classList.toggle('hidden',!g&&mode!=='loading')
    this.ui.innerHTML=''
    if(mode==='play'){
      this.input.clear()
      this.input.request()
      if(g){positionCamera(g);g.p.shot=max(g.p.shot,.074)}
    }else if(mode!=='intro'&&mode!=='loading')this.input.release()
    if(this.view){this.view.pipe.params.exposure=1;this.view.pipe.params.fade=1}
    switch(mode){
      case 'loading':this.ui.innerHTML=loadScreen();break
      case 'title':this.activeMenu=0;this.ui.innerHTML=title(this.storage.read(),this.settings.master);break
      case 'intro':this.cinema.innerHTML=intro();break
      case 'pause':this.persist();this.ui.innerHTML=pause(g!);break
      case 'credits':this.ui.innerHTML=credits();break
      case 'confirm':
        this.ui.innerHTML=arg==='import'&&this.pendingSave?
          modal('Import save','Load expedition?',site(this.pendingSave.checkpoint).name+'  •  '+Math.floor(this.pendingSave.playtime/60)+' min played. Your current expedition will be kept as the previous save.',
            action('back','Cancel','back',false)+action('load-import','Load save','play'))
          :arg==='new'?modal('Saved expedition','Start again?','The current expedition will become your previous save. You can restore it here later.',
          action('back','Cancel','back',false)+action('new-confirm','New expedition')+(this.storage.read(BACKUP_KEY)?btn('restore','Restore previous save','text-btn'):''))
          :modal('Checkpoint','Return to safety?','You will return to the last safe station with a restored suit. Any active race or defense wave will end.',
          action('back','Cancel','back',false)+action('respawn','Return','travel'))
        break
      case 'death':this.ui.innerHTML=modal('Suit telemetry lost','Signal lost','Reconstruct at the last checkpoint. Collected alloy, completed missions and discovered locations are retained.',action('respawn','Reconstruct','shield'));break
      case 'dialogue':this.line=0;this.ui.innerHTML=dialogue(this.talk!,this.line);break
      case 'choice':this.ui.innerHTML=choice();break
      case 'ending':this.ui.innerHTML=ending(g!);break
      case 'echo':{
        const n=Number(arg.slice(5)),log=LOGS[n]
        this.ui.innerHTML=modal('Recording '+pad2(n+1)+' / 09',log.title,log.text+'<br><br><span class="mono accent">'+log.author+'</span>',action('resume','Close','check'));break
      }
      case 'tuning':this.dials=[1,2,3];this.dial=0;this.showTune();break
      case 'photo':
        this.photo={yaw:g!.p.yaw,pitch:g!.p.pitch,dist:4.36,fov:56,exposure:1,hidden:false,dragging:false,x:0,y:0}
        this.paintPhoto();break
      case 'settings':case 'guide':case 'journal':case 'gear':case 'map':
        this.selected='';this.drawPanel(mode)
        if(mode==='map')this.chart.mount(g!,arg as SiteId||undefined)
        break
    }
  }
  drawPanel(mode:Screen){
    const g=this.game
    const body=mode==='settings'?preferences(this.settings,Boolean(g||this.storage.read())):mode==='guide'?guide():mode==='gear'?gear(g!):mode==='map'?mapMarkup():journal(g!,this.selected)
    this.ui.innerHTML=framePanel(mode,body,g)
  }
  showTune(){this.ui.innerHTML=tuning(this.arg,this.dials,this.dial)}
  paintPhoto(){this.ui.innerHTML=photoUI(this.photo.hidden,this.photo.exposure,this.photo.fov)}
  async launch(saved?:Save){
    if(this.loading)return
    this.loading=true;this.set('loading');this.input.request()
    const progress=(v:number)=>{
      id('percent').textContent=Math.round(v*100)+'%'
      const el=this.ui.querySelector<HTMLElement>('.progress span')
      if(el)el.style.width=v*100+'%'
    }
    try{
      await frame();await frame()
      if(!this.view){
        this.view=new WorldView(this.canvas,this.settings)
        await this.view.init(progress)
      }else{this.view.effects.reset();this.view.pipe.resize()}
      const g=this.game=new Game(this.view.world,this.settings,saved)
      this.hud.reset()
      progress(.86);await frame()
      this.view.draw(g,g.camera,0)
      progress(.95);await frame()
      this.view.draw(g,g.camera,0)
      progress(1);await frame()
      this.loading=false;this.last=performance.now()
      this.set(saved?'play':'intro')
      this.persist()
    }catch(e){
      console.error(e)
      this.fail('This game requires hardware-accelerated WebGL 2. Open it in a desktop browser with graphics acceleration enabled. If the problem continues, try closing other graphics-heavy tabs.')
    }
  }
  skip(){if(this.mode==='intro'){this.input.clear();this.set('play')}}
  drain(){
    const g=this.game;if(!g)return
    for(const e of g.events.splice(0)){
      this.sound.cue(e)
      if(e.type==='save')this.persist()
      if(e.type==='dialogue'){this.talk=e.data;this.set('dialogue');continue}
      if(e.type==='screen'){
        if(e.screen==='fastTravel')this.set('map',e.arg)
        else this.set(e.screen,e.arg)
        continue
      }
      if(e.type==='fx'||e.type==='trace')this.view?.signal(e,g)
      else this.hud.signal(e)
    }
  }
  private cinematic():Lens{
    const g=this.game!,p=g.p
    const camera:Lens={...g.camera,pos:vec(),dir:vec()}
    if(this.mode==='intro'){
      const a=smooth(0,6.32,this.elapsed),b=1.-a
      camera.pos.copy(g.camera.pos).add(vec(-11.42*b,13.64*b,6.4*b))
      camera.pitch=mix(-.213,g.camera.pitch,a)
      camera.yaw=mix(.279,g.camera.yaw,a)
      camera.fov=mix(48,g.camera.fov,a)
      camera.roll=b*-.021
      this.view!.pipe.params.fade=smooth(0,1.43,this.elapsed)
    }else if(this.mode==='dialogue'){
      const npc=g.story.crew.find(n=>n.id===this.talk?.speaker)
      const center=npc?.pose.pos.clone()??p.pos.clone()
      center.y+=1.418
      const face=npc?.pose.facing??0
      const aspect=this.canvas.clientWidth/this.canvas.clientHeight
      const ease=1.-Math.exp(-.38*this.elapsed)
      const distance=2.18-.131*ease
      // Choose a clear reverse angle and frame the speaker beside the subtitle panel.
      let best=-1
      for(const side of [-.41,.41,-.12,.12,-.86,.86]){
        const angle=face+side+.029*ease
        const ray=forward(angle,.095)
        const reach=g.world.trace(center,ray,distance,.148).dist
        if(reach<=best)continue
        best=reach
        camera.pos.copy(center).addScaledVector(ray,reach)
        camera.yaw=angle+PI+Math.atan(min(.58,aspect*.182))*smooth(.93,1.25,aspect)
        if(reach>=distance-.04)break
      }
      camera.omitPilot=true
      camera.pitch=aspect<1.1?-.177:-.094;camera.roll=0;camera.fov=41
    }else if(this.mode==='photo'){
      const s=this.photo,target=p.pos.clone().add(vec(0,1.137,0))
      camera.yaw=s.yaw;camera.pitch=s.pitch;camera.fov=s.fov;camera.roll=0
      const dir=forward(s.yaw,s.pitch).negate()
      const maxRange=g.world.trace(target,dir,s.dist,.12,true).dist
      camera.pos.copy(target).addScaledVector(dir,maxRange)
      this.view!.pipe.params.exposure=s.exposure
    }
    camera.dir.copy(forward(camera.yaw,camera.pitch))
    return camera
  }
  private download(blob:Blob,filename:string){
    exportFile(blob,filename,()=>this.message('Couldn’t export the file.'))
  }
  capture(){
    const v=this.view,g=this.game
    if(!v||!g)return
    const cam=this.cinematic()
    v.draw(g,cam,0)
    v.pipe.renderer.domElement.toBlob(blob=>{
      if(!blob){this.message('Capture unavailable');return}
      this.download(blob,'AAYUX-'+Date.now()+'.png')
      this.message('Photo captured')
    },'image/png')
  }
  private step(dt:number,realDt:number,pad:Gamepad|null){
    const view=this.view!,g=this.game!
    if(this.mode==='play'){
      this.accumulator+=dt
      const tick=1/120
      let sampled:Command|undefined
      while(this.accumulator>=tick&&this.mode==='play'){
        if(!sampled)sampled=this.input.sample(dt,pad)
        g.update(sampled,tick)
        sampled.lookX=sampled.lookY=0;sampled.slot=-1;sampled.pressed.clear()
        this.accumulator-=tick
        if(g.events.length){
          this.drain()
          if(this.mode!=='play')break
        }
      }
      if(this.mode==='play'){
        view.pipe.adapt(realDt)
        view.draw(g,g.camera,dt)
        this.hud.step(g,view.pipe.camera,dt,this.fps,this.input.usePad,this.input.locked)
      }
    }else if(this.mode==='intro'||this.mode==='dialogue'||this.mode==='photo'){
      if(this.mode==='intro'&&this.elapsed>=6.38){this.skip();return}
      if(this.mode==='intro'||this.mode==='dialogue'){
        g.clock+=dt
        if(this.mode==='dialogue'){
          const n=g.story.crew.find(n=>n.id===this.talk?.speaker)
          if(n){
            n.pose.facing=n.pose.yaw=bearing(n.pose.pos,g.p.pos)
            n.pose.velocity.set(0,0,0)
          }
        }
      }
      view.draw(g,this.cinematic(),this.mode==='photo'?0:dt)
    }
  }
  private loop=(time:number)=>{
    const elapsed=max(0,(time-this.last)/1000),dt=min(elapsed,.074)
    this.last=time;this.elapsed+=dt;this.real+=dt
    if(elapsed>.001&&elapsed<.16)this.fps=damp(this.fps,1/elapsed,3.17,elapsed)
    try{
      const pad=this.input.pad()
      if(this.view&&this.game&&inGame(this.mode))this.step(dt,elapsed,pad)
      this.sound.update(this.game,dt,this.mode==='play'||this.mode==='intro')
    }catch(e){
      console.error(e);this.persist();this.fail('The expedition was interrupted. Reload to return to the latest local checkpoint.')
    }
    requestAnimationFrame(this.loop)
  }
}
const pad2=(n:number)=>String(n).padStart(2,'0')
