import '../../src/ui/base.css'
import { WorldView,type Lens } from '../../src/render/world'
import { defaults } from '../../src/render/settings'
import { Game } from '../../src/game/game'
import { freshSave } from '../../src/game/profile'
import { neutral } from '../../src/core/input'
import { bearing, vec, forward, right, wrap, mix, dist, smooth, clamp, type V3 } from '../../src/core/math'
import { Hud } from '../../src/ui/hud'
import { compose, startGraphics } from './graphics'

type Take={id:string,seconds:number,at:[number,number,number,number,number],preroll?:number,crop?:number,hud?:boolean}
const takes:Take[]=[
  {id:'pilot',seconds:3,at:[8,680,-.075,-.09,6.5]},
  {id:'leap',seconds:3,at:[7,669,-.09,-.09,9.5],preroll:.35,crop:.448},
  {id:'orbit',seconds:3.5,at:[8,680,0,0,16]},
  {id:'haven',seconds:2.5,at:[30.9,502.7,-.22,-.02,302]},
  {id:'wake',seconds:3,at:[85,391,-.34,-.058,15],preroll:.65,crop:.522},
  {id:'slipstream',seconds:3,at:[285,585,0,-.094,328],preroll:1.55},
  {id:'storm',seconds:2,at:[-52,326,-.67,-.042,165.55],preroll:.53},
  {id:'choir',seconds:2,at:[8,680,0,0,452]},
  {id:'snow',seconds:1.5,at:[8,680,0,0,267]},
  {id:'strike',seconds:2.5,at:[592,149,.21,.09,376],preroll:.76,hud:true,crop:.44},
  {id:'core',seconds:2,at:[572,119,0,.035,379],hud:true,crop:.44},
  {id:'aurora',seconds:2,at:[8,680,0,0,754]},
  {id:'harrow',seconds:2,at:[-112,-753,0,.57,864]},
  {id:'laststand',seconds:4,at:[-112,-755,0,.51,864],preroll:1.5,hud:true,crop:.445},
  {id:'end',seconds:4,at:[8,680,0,0,19]}
]
let head=0
const reel=takes.map(s=>{
  const entry={...s,start:head,frames:Math.round(s.seconds*30)}
  head+=entry.frames
  return entry
})
const preview=location.search.includes('proof')
const settings={...defaults,quality:preview?'high' as const:'ultra' as const,sway:.5,flash:false,guides:false}
const source=document.querySelector('#scene') as HTMLCanvasElement
const view=new WorldView(source,settings)
const hud=new Hud()
const createCanvas=(w:number,h:number)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
const wide=createCanvas(innerWidth,innerHeight)
const feed=createCanvas(1080,1350)
function setup(s:Take){
  const [x,z,yaw,pitch,clock]=s.at
  const save=freshSave()
  save.flags.push('intro','distress','secure','iona','mounted')
  save.riding=['wake','storm'].includes(s.id)
  if(['harrow','laststand'].includes(s.id)){
    save.flags.push('wind','kiln','lens')
    save.cleared=['point-0','point-1','point-2']
  }
  if(s.id==='core')save.cleared=['kiln-0','kiln-1','kiln-2','kiln-3']
  save.weapon=s.id==='core'||s.id==='laststand'?2:0
  save.levels.output=2;save.levels.coil=2;save.levels.thrust=2
  save.pos=view.world.land.at(x,z,save.riding?1.52:0).toArray()
  save.yaw=yaw;save.pitch=pitch;save.clock=clock
  const g=new Game(view.world,settings,save)
  if(s.id==='slipstream')g.story.startRace()
  view.effects.reset();view.pipe.frame=0;hud.reset()
  return g
}
function drive(g:Game,id:string,t:number,step:number){
  const q=neutral(),p=g.p
  const steer=(yaw:number,pitch:number,rate=.085)=>{
    const k=1-p.aim*.52
    q.lookX=clamp(wrap(yaw-p.yaw)*rate,-.032,.032)/k
    q.lookY=clamp((p.pitch-pitch)*rate,-.031,.031)/k
  }
  const aim=(pt:V3,rate=.127)=>{
    const at=g.camera.pos
    steer(bearing(at,pt),Math.atan2(pt.y-at.y,dist(at,pt)),rate)
  }
  if(id==='leap'){
    q.z=1;q.sprint=true;q.space=t>.26
    if(step===32)q.pressed.add('Space')
    steer(-.07+.08*t,-.11-.23*smooth(.2,2.8,t))
  }
  if(id==='wake'||id==='storm'||id==='slipstream'){
    q.z=1;q.sprint=true
    if(id==='slipstream'){
      const gate=g.story.gates[g.story.race!.gate]
      steer(bearing(p.pos,gate),-.092,.045)
    }else if(id==='wake')steer(-.34+.19*t,-.081)
    else steer(-.67-.1*t,-.028)
  }
  if(id==='strike'){
    const e=g.combat.enemies.find(a=>a.alive&&a.faction==='kiln')
    if(e)aim(e.pos,.07)
    q.x=-.62;q.z=.53;q.fire=t>-.22
    if(step===9)q.pressed.add('KeyQ')
  }
  if(id==='core'){
    const o=g.world.byId.get('core-0')!
    aim(o.pos.clone().add(vec(0,o.height*.59,0)))
    q.fire=t>.568&&!o.dead;q.z=.58;q.aim=t<.71
  }
  if(id==='laststand'&&g.combat.boss){
    aim(g.combat.boss.pos,.12)
    q.x=t<1.4?-.74:.58;q.z=.4
    q.fire=t>.02
    q.space=t>1.4&&t<3.3
    if(step===169)q.pressed.add('Space')
  }
  g.update(q,1/120)
}
function shot(g:Game,id:string,t:number,u:number):Lens{
  const p=g.p,head=p.pos.clone().add(vec(0,1.47,0))
  const lens=(pos:V3,yaw:number,pitch:number,fov:number,roll=0,omitPilot=true)=>
    ({pos,dir:forward(yaw,pitch),yaw,pitch,roll,fov,omitPilot})
  const at=(pos:V3,target:V3,fov:number,roll=0,omit=false)=>
    lens(pos,bearing(pos,target),Math.atan2(target.y-pos.y,dist(pos,target)),fov,roll,omit)
  if(id==='pilot'){
    const a=mix(-.73,-.045,u),d=1.44+1.28*u
    const pos=head.clone().addScaledVector(forward(a),-d).addScaledVector(right(a),.4)
    pos.y+=.06+u*.39
    return lens(pos,a,.12-u*.105,51+3*u,.018*(1-u),false)
  }
  if(id==='orbit')return lens(vec(-15+30*u,85+10*u,660-42*u),.205-.19*u,-.112-.095*u,59-.7*u,-.026+.026*u)
  if(id==='haven'){
    const pos=view.world.land.at(28.57+.818*u,502.51-.942*u,1.51+.09*u)
    const target=g.story.actor('iona').pose.pos.clone().add(vec(.155,1.417,0))
    return at(pos,target,40)
  }
  if(id==='wake'){
    const a=p.facing+1.54-1.38*u
    const pos=p.pos.clone().addScaledVector(forward(a),-6.27-.38*u)
    pos.y+=.74+u*.8
    return at(pos,p.pos.clone().add(vec(0,.53,0)).addScaledVector(forward(p.facing),.34),49+.75*u,-.042+.025*u)
  }
  if(id==='choir')return lens(vec(-524-33*u,54+7*u,121+15*u),-1.32+.172*u,-.035+.046*u,57,.027)
  if(id==='snow')return lens(vec(423-19*u,96-9*u,-400-24*u),-.28+.144*u,-.174+.12*u,54,-.046)
  if(id==='aurora')return lens(vec(33-11*u,23+6*u,510-9*u),-.127+.14*u,.021+.139*u,62)
  if(id==='harrow'&&g.combat.boss){
    const b=g.combat.boss.pos
    return at(b.clone().add(vec(10.4-14.4*u,-5.48,14+6*u)),b,43+7*u,.06-.09*u)
  }
  if(id==='end')return lens(vec(20-21*u,41+6*u,443-18*u),-.175+.19*u,-.052+.04*u,58)
  return g.camera
}
function overlay(g:Game,dt:number){
  const c=hud.ctx
  c.clearRect(0,0,innerWidth,innerHeight)
  c.save();c.shadowColor='rgba(0,10,15,.92)';c.shadowBlur=5;c.shadowOffsetY=1
  c.textAlign='center';c.textBaseline='middle'
  hud['opponents'](g,view.pipe.camera,dt);hud['crosshair'](g)
  c.restore()
}
async function write(canvas:HTMLCanvasElement,name:string,token:string){
  const data=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',preview?.907:.97))
  const response=await fetch('/export/'+token+'/'+name+'.jpg',{method:'POST',body:data})
  if(!response.ok)throw Error('Failed to export '+name)
}
async function capture(index:number,token:string){
  const s=reel[index],id=s.id,g=setup(s)
  const sounds:any[]=[]
  const rendering:Promise<void>[]=[]
  for(let f=-Math.round((s.preroll||0)*30);f<s.frames;f++){
    for(let n=0;n<4;n++){
      const step=f*4+n
      drive(g,id,step/120,step)
      for(const e of g.events){
        if(e.type==='fx'||e.type==='trace')view.signal(e,g)
        if(e.type==='popup')hud.signal(e)
        if(e.type==='sound'&&f>=0)sounds.push([s.start/30+step/120,e.name,e.volume??1,e.pitch??1,e.pos?.distanceTo(g.p.pos)??0])
      }
      g.events.length=0
    }
    const t=f/30,u=clamp(f/(s.frames-1)),dt=1/30
    const camera=shot(g,id,t,u)
    const publish=f>=0&&(!preview||f===0||f===s.frames-1||f===Math.floor(s.frames/2)||f===Math.floor(s.frames*.28)||f===Math.floor(s.frames*.75))
    if(!publish){
      view.align(g,camera);view.effects.update(g,view.pilot,dt)
      if(s.hud)overlay(g,dt)
      continue
    }
    if(f===0)view.draw(g,camera,0)
    view.draw(g,camera,dt)
    if(s.hud)overlay(g,dt)
    const number=String(s.start+f).padStart(4,'0')
    const paint=(canvas:HTMLCanvasElement,portrait:boolean)=>{
      const ctx=canvas.getContext('2d',{alpha:false})!
      const width=canvas.width,height=canvas.height
      const crop=portrait?width/height*9/16:1
      const center=id==='pilot'?.403+.046*u:id==='core'?.441-.06*g.p.aim:id==='aurora'?.412+.028*u:(s.crop??.5)
      const left=portrait?center-crop*.5:0
      for(const img of s.hud?[source,hud.canvas]:[source]){
        ctx.drawImage(img,left*img.width,0,crop*img.width,img.height,0,0,width,height)
      }
      compose(ctx,portrait,id,t,u,(s.start+f)/30)
      return write(canvas,(portrait?'feed':preview?'story':'wide')+'/'+number,token)
    }
    rendering.push(paint(wide,false))
    if(!preview)rendering.push(paint(feed,true))
    while(rendering.length>4)await rendering.shift()
  }
  await Promise.all(rendering)
  const summary=JSON.stringify({pos:g.p.pos.toArray().map(Math.round),kills:g.stats.kills,shots:g.stats.shots,hits:g.stats.hits,gate:g.story.race?.gate,core:g.has('core-0'),boss:g.combat.boss?.hp,broken:g.broken.size,gl:view.pipe.renderer.getContext().getError()})
  return {sounds,summary}
}
async function boot(){
  await Promise.all([view.init(()=>{}),startGraphics()])
  console.log('AAYUX render',view.pipe.width,view.pipe.height)
  Object.assign(window,{film:{reel,capture}})
}
boot()
