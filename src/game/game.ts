import { vec,min,max,abs,clamp,dist,sin,cos,damp,wrap,type V3,PI } from '../core/math'
import type { Command } from '../core/input'
import type { Physics } from '../world/physics'
import { site,type SiteId } from '../world/atlas'
import { WAYSTATIONS } from '../world/settlements'
import { createPlayer,motion,positionCamera,type Player } from './motion'
import {Combat} from './combat'
import {Story} from './story'
import { cost,UPGRADES,freshSave,type MissionId,type RecordStats,type Save,type Upgrade,type Signal,type SoundId,type FxId,type RadioVoice } from './profile'
import {windState} from '../world/weather'
import type {Settings} from '../render/settings'

export class Game{
  events:Signal[]=[]
  camera={pos:vec(),dir:vec(0,0,-1),pitch:0,yaw:0,roll:0,fov:63,hideBody:false}
  p:Player
  clock:number
  playtime:number
  checkpoint:SiteId
  flags:Set<string>
  broken:Set<string>
  cleared:Set<string>
  levels:Record<Upgrade,number>
  stats:RecordStats
  tracked:MissionId
  best:number
  marker?:V3
  combat:Combat
  story:Story
  weather=windState(0)
  dead=false
  edgeDelay=0
  autoSave=0
  dirty=false
  scanCenter=vec()
  scanTime=-100
  hitDelay=0
  has=(key:string)=>this.flags.has(key)
  constructor(public world:Physics,public settings:Settings,s:Save=freshSave()){
    this.p=createPlayer(s)
    this.checkpoint=s.checkpoint
    this.clock=s.clock;this.playtime=s.playtime;this.flags=new Set(s.flags)
    this.broken=new Set(s.broken);this.cleared=new Set(s.cleared);this.levels={...s.levels};this.stats={...s.stats}
    this.tracked=s.tracked;this.best=s.best
    if(s.marker)this.marker=vec().fromArray(s.marker)
    this.p.charge=min(this.capacity,s.charge??this.capacity)
    if(this.p.charge===0)this.p.reload=1.13
    this.world.restore(s.broken)
    this.p.pos.y=max(-.88,this.p.pos.y,this.world.land.height(this.p.pos.x,this.p.pos.z))
    this.p.smoothedY=this.p.pos.y
    this.p.onGround=!s.riding&&this.p.pos.y<=this.world.land.height(this.p.pos.x,this.p.pos.z)+.3
    this.p.invulnerable=2.3
    positionCamera(this)
    this.combat=new Combat(this)
    this.story=new Story(this)
    this.combat.recreate()
    if(s.active){
      if(s.active.race&&s.riding)this.story.race={...s.active.race}
      if(s.active.siege&&!this.has('lens'))this.story.siege={...s.active.siege}
      this.combat.restore(s.active.units)
    }
    this.weather=windState(this.clock)
    this.story.update(0)
    this.combat.getTarget()
  }
  get capacity(){return 100+24*this.levels.coil}
  get maxShield(){return 75+25*this.levels.armor}
  get underFire(){return this.combat.danger>0||this.p.damageDelay>0||Boolean(this.story.siege)||Boolean(this.combat.boss)}
  save():Save{
    const p=this.p
    return {
      version:1,savedAt:Date.now(),clock:this.clock,playtime:this.playtime,pos:p.pos.toArray(),yaw:p.yaw,
      first:p.first,pitch:p.pitch,energy:p.energy,charge:p.charge,
      active:{units:this.combat.snapshot(),race:this.story.race?{...this.story.race}:undefined,siege:this.story.siege?{...this.story.siege}:undefined},
      shield:p.shield,hp:max(p.hp,1),patches:p.patches,alloy:p.alloy,checkpoint:this.checkpoint,flags:[...this.flags],
      broken:[...this.broken],levels:{...this.levels},stats:{...this.stats},tracked:this.tracked,
      marker:this.marker?.toArray(),best:this.best,weapon:p.weapon,riding:p.riding,cleared:[...this.cleared]
    }
  }
  complete(id:string){this.flags.add(id);this.dirty=true}
  toast(text:string,sub?:string,kind:'loot'|'alert'|'story'|'location'|'info'='info'){
    this.events.push({type:'toast',text,sub,kind})
  }
  radio(speaker:RadioVoice,text:string){this.events.push({type:'radio',speaker,text})}
  sound(name:SoundId,pos?:V3,pitch=1,volume=1){this.events.push({type:'sound',name,pos:pos?.clone(),pitch,volume})}
  effect(name:FxId,pos:V3,color:number,scale=1,dir?:V3){
    this.events.push({type:'fx',name,pos:pos.clone(),color,scale,dir:dir?.clone()})
  }
  mount(){
    const p=this.p
    if(!this.has('iona')){this.toast('Skimmer offline','Find Iona at Haven','info');return}
    p.riding=!p.riding
    if(p.riding){
      if(this.story.siege||this.combat.boss&&dist(p.pos,site('crown'))<93){
        p.riding=false;this.toast('Drive jammed','Clear the defense zone first','alert');return
      }
      p.facing=p.yaw;p.crouch=0;p.swim=false;p.jet=0;p.wield=0;p.aim=0;p.dashTime=0;p.attack=0
      p.pos.y=max(p.pos.y,this.world.land.height(p.pos.x,p.pos.z)+.97,1.024)
      p.velocity.y=1.326
      this.sound('boost')
      this.effect('pulse',p.pos,0x47eeff,.49)
      if(!this.has('mounted')){
        this.complete('mounted')
        this.toast('Skimmer online','Shift  Boost     •     Space  Lift     •     V  Dismount','info')
      }
    }else{
      p.coast=0;p.velocity.multiplyScalar(.38);p.velocity.y=max(1.832,p.velocity.y)
      p.onGround=false;p.airTime=.19
      this.sound('hiss')
      this.effect('sparks',p.pos,0x91faff,.62)
    }
  }
  reward(amount:number,reason:string){
    this.p.alloy+=amount;this.stats.earned+=amount;this.dirty=true
    this.toast('+ '+amount+' alloy',reason,'loot')
    this.sound('pick',undefined,.86+Math.min(.3,amount*.01),.57)
  }
  upgrade(key:Upgrade){
    const n=this.levels[key],price=cost(key,n)
    if(n>=3||price>this.p.alloy)return false
    this.levels[key]++
    this.p.alloy-=price
    if(key==='armor')this.p.shield=this.maxShield
    if(key==='coil')this.p.charge=this.capacity
    this.sound('vault');this.dirty=true
    return true
  }
  rest(){
    this.p.shield=this.maxShield;this.p.hp=100;this.p.patches=3
    this.p.charge=this.capacity;this.p.energy=100;this.p.reload=0;this.p.jetLock=false
    this.p.damageDelay=0
    this.sound('patch')
    this.effect('heal',this.p.pos,0x58ffa9)
    this.toast('Suit restored','Health, shields and patches replenished','info')
    this.dirty=true
  }
  hurt(amount:number,from?:V3){
    const p=this.p
    if(p.invulnerable>0||this.dead||this.story.race)return
    const power=amount*(this.settings.difficulty==='story'?.46:this.settings.difficulty==='veteran'?1.37:1)
    let d=power
    const absorbed=min(d,p.shield)
    p.shield-=absorbed;d-=absorbed
    p.hp=max(0,p.hp-d)
    p.damageDelay=4.46;p.hit=min(1,.32+power*.026)
    p.shake=max(p.shake,p.hit*.74)
    p.invulnerable=.099
    if(from)p.hitAngle=Math.atan2(from.x-p.pos.x,p.pos.z-from.z)
    this.sound(p.shield>0?'hitShield':'land',undefined,p.shield>0?1:.74)
    this.effect('sparks',p.eye,p.shield>0?0x5cf5ff:0xff6119,.51)
    if(p.hp<=0){
      this.dead=true;this.stats.deaths++
      this.events.push({type:'screen',screen:'death'})
    }
  }
  canTravel(id:SiteId){
    return this.has('site-'+id)&&!this.underFire&&!this.story.race&&WAYSTATIONS.some(([key])=>key===id)
  }
  relocate(id:SiteId,respawn=false){
    if(!respawn&&!this.canTravel(id))return false
    const p=this.p,dest=site(id)
    const post=WAYSTATIONS.find(t=>t[0]===id)
    const x=post?post[1]+1.86:dest.x
    const z=post?post[2]+2.57:dest.z+3
    p.pos.copy(this.world.land.at(x,z,.114))
    p.velocity.set(0,0,0)
    p.yaw=p.facing=post?Math.atan2(dest.x-x,z-dest.z):0;p.pitch=-.091
    p.smoothedY=p.pos.y
    p.riding=false;p.bank=0;p.ride=0;p.first=false;p.jetLock=false;p.jet=0;p.boom=0;p.coast=0;p.aim=0;p.attack=0
    p.onGround=true;p.swim=false;p.invulnerable=respawn?4.8:2
    p.hp=100;p.shield=this.maxShield;p.charge=this.capacity;p.patches=3;p.energy=100
    p.hit=0;p.damageDelay=0;p.reload=0;p.pulseCD=0;p.dashTime=0;p.dashCD=0
    this.checkpoint=id
    this.combat.bullets=[];this.combat.novas=[];this.combat.danger=0
    this.dirty=true;this.dead=false;this.marker=undefined
    this.scanTime=-100
    this.story.regionCD=0
    this.clock+=8.5
    this.toast(dest.name,respawn?'Reconstruction complete':'Transit complete','location')
    this.sound('vault')
    positionCamera(this)
    return true
  }
  respawn(){
    this.story.siege=undefined;this.story.race=undefined
    this.combat.recreate()
    this.relocate(this.checkpoint,true)
  }
  patch(){
    const p=this.p
    if(p.patchCD>0)return
    if(!p.patches){this.toast('No repair patches','Find a supply crate or travel station','info');return}
    if(p.hp>=100&&p.shield>=this.maxShield){this.toast('Suit at full strength');return}
    p.hp=min(100,p.hp+62);p.shield=min(this.maxShield,p.shield+38)
    p.patches--;p.patchCD=1.55;p.invulnerable=.43
    this.effect('heal',p.pos,0x70ffa6);this.sound('patch')
  }
  update(q:Command,dt:number){
    if(this.dead)return
    this.clock+=dt;this.playtime+=dt;this.edgeDelay-=dt;this.autoSave+=dt
    const w=windState(this.clock)
    if(w.flash>.42&&this.weather.flash<=.42&&this.hitDelay<=0){this.sound('thunder');this.hitDelay=4}
    this.weather=w;this.hitDelay-=dt
    const p=this.p
    for(const key of ['damageDelay','dashCD','pulseCD','shot','slide','slideCD','dashTime','patchCD','invulnerable','attack'] as const)
      p[key]=max(0,p[key]-dt)
    if(p.damageDelay<=0){
      if(p.shield<this.maxShield){
        p.shield=min(this.maxShield,p.shield+15*dt)
        if(p.shield>=this.maxShield)this.sound('shield')
      }
      if(!this.combat.danger&&p.hp<100)p.hp=min(100,p.hp+dt*3.514)
    }
    if(q.pressed.has('KeyH'))this.patch()
    motion(this,q,dt)
    this.combat.update(q,dt)
    if(this.dead)return
    this.story.update(dt)
    if(q.pressed.has('KeyE'))this.story.interact()
    if((this.dirty&&this.autoSave>.862)||this.autoSave>17){
      this.events.push({type:'save'});this.dirty=false;this.autoSave=0
    }
  }
}
