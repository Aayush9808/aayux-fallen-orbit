import { clamp,cos,sin,PI,TAU,vec,sqrt,dist,min,max,abs,sq,random,d2,bearing,wrap,damp,turn,forward,right,type V3 } from '../core/math'
import { sphereCast, type Prop } from '../world/physics'
import { EMITTERS, type Encounter } from './profile'
import type { Command } from '../core/input'
import type { Game } from './game'

export const HUNTERS={
  scout: {name:'Seeker', hp:54, speed:7.5, r:1.01, range:23, power:8, cooldown:2.8, wind:.74, shots:2, scale:1},
  dart:  {name:'Razor', hp:42, speed:12.4, r:.84, range:6, power:17, cooldown:2.41, wind:.62, shots:1, scale:.86},
  forge: {name:'Bulwark',hp:226,speed:4.8,r:1.94,range:27,power:13,cooldown:3.98,wind:1.32,shots:4,scale:1.64},
  medic: {name:'Weaver',hp:78,speed:6.8,r:1.19,range:34,power:10,cooldown:3.46,wind:.96,shots:1,scale:1.14},
  warden:{name:'The Harrow',hp:1740,speed:8.6,r:4.198,range:33,power:16,cooldown:3.12,wind:1.12,shots:6,scale:3.47}
}
export type EnemyKind=keyof typeof HUNTERS
export type Brain='patrol'|'search'|'pursuit'|'orbit'|'winding'|'attack'|'evade'|'stunned'|'repair'
export class Enemy{
  pos:V3
  home:V3
  velocity=vec()
  target=vec()
  goal=vec()
  locked=vec()
  hp:number
  yaw=0;roll=0
  phase=0;cd=2;time=0;think=0;hurt=0;stun=0;memory=0;burst=0;wind=0;shot=0;dodge=0;turnSide=1;alert=0;outer=0;chase=0;dash=0
  bossPhase=1;special=7;anchor=false;anchored=false;absorbed=0
  evadeCD=0;stuck=0
  alive=true;visible=false;isAlert=false;active=false
  brain:Brain='patrol'
  ally?:Enemy
  stats:typeof HUNTERS[EnemyKind]
  constructor(public id:string,public kind:EnemyKind,base:V3,seed:number,public faction:string){
    this.home=base.clone();this.pos=base.clone()
    this.pos.y+=kind==='warden'?10:3.8
    this.stats=HUNTERS[kind];this.hp=this.stats.hp
    this.phase=seed*TAU;this.turnSide=seed>.5?1:-1;this.yaw=this.phase
    this.cd=1.42+seed*1.88;this.think=seed*.27;this.goal.copy(this.pos)
  }
  get radius(){return this.stats.r}
  get size(){return this.stats.scale}
}
export type Bullet={pos:V3,vel:V3,life:number,power:number,kind:EnemyKind,owner:Enemy,rad:number}
export type Nova={pos:V3,age:number,delay:number,range:number,hit:boolean,kind:'ring'|'strike'}
export type Target={point:V3,range:number,enemy?:Enemy,prop?:Prop,weak:boolean}

export class Combat {
  enemies:Enemy[]=[]
  bullets:Bullet[]=[]
  novas:Nova[]=[]
  random=random(2109)
  counter=0
  target:Target={point:vec(),range:0,weak:false}
  mark=0
  killed=0
  crit=false
  cooldown=0
  boss?:Enemy
  danger=0
  bossDelay=0
  previousRam=-100
  constructor(public g:Game){}
  recreate() {
    this.enemies=[];this.bullets=[];this.novas=[];this.boss=undefined
    if(this.g.has('distress')&&!this.g.has('secure'))this.firstWave()
    const groups:[string,number,number,EnemyKind[]][]=[
      ['kiln',590,115,['scout','medic','scout','dart']],
      ['slag',616,145,['forge','scout','dart']],
      ['ice',403,-458,['dart','scout','scout']],
      ['sail',-566,175,['scout','scout']],
      ['west',-687,92,['medic','dart','scout']],
      ['north',-523,38,['forge','dart']],
      ['grove',-693,-532,['scout','dart','scout']],
      ['hull',-176,28,['forge','medic','scout']],
      ['cliff',817,-236,['dart','scout','dart']],
      ['dep',-505,662,['scout','dart']],
      ['point',-114,-722,['forge','scout','scout']],
      ['harbor',300,686,['dart','scout']],
      ['band',121,-193,['medic','scout','scout']],
      ['cove',-35,171,['scout','dart']],
      ['quay',-133,689,['scout','forge']],
      ['reef',-429,-270,['dart','dart','dart']],
      ['run',604,557,['scout','medic','scout']],
      ['rim',-703,-732,['forge','scout','dart']]
    ]
    for(const [key,x,z,types] of groups)types.forEach((k,i)=>{
      const id=key+'-'+i,a=TAU*i/types.length+.431
      if(!this.g.cleared.has(id))this.spawn(id,k,x+sin(a)*14,z+cos(a)*14,key)
    })
  }
  snapshot():Encounter[]{
    return this.enemies.filter(e=>e.alive&&(e.faction==='boss'||e.faction==='siege'||e.hp<e.stats.hp||e.isAlert)).map(e=>({
      id:e.id, kind:e.kind, faction:e.faction,pos:e.pos.toArray(),hp:e.hp,phase:e.bossPhase,link:e.anchor
    }))
  }
  restore(units:Encounter[]){
    const g=this.g
    for(const u of units){
      const temp=u.faction==='boss'||u.faction==='siege'
      if(u.faction==='boss'&&g.has('harrow')||u.faction==='siege'&&!g.story.siege)continue
      let e=this.enemies.find(o=>o.id===u.id)
      if(!e&&temp)e=this.spawn(u.id,u.kind,u.pos[0],u.pos[2],u.faction)
      if(!e||e.kind!==u.kind||e.faction!==u.faction)continue
      e.pos.fromArray(u.pos)
      e.pos.y=max(e.pos.y,max(0,g.world.land.height(e.pos.x,e.pos.z))+e.radius)
      e.hp=min(e.stats.hp,u.hp);e.bossPhase=u.phase;e.anchor=u.link
      e.isAlert=dist(e.pos,g.p.pos)<80;e.target.copy(g.p.eye);e.memory=e.isAlert?6:0
      e.cd=max(e.cd,2.1)
      if(e.kind==='warden')this.boss=e
    }
    if(this.boss)this.boss.anchored=this.anchors.length>0
  }
  firstWave(){
    for(let i=0;i<2;i++){
      const id='tutorial-'+i
      if(!this.g.cleared.has(id)){
        const e=this.spawn(id,'scout',i?13:-1,i?611:603,'tutorial')
        e.pos.y+=7+i*3;e.cd=3.7+i;e.isAlert=true;e.target.copy(this.g.p.pos);e.memory=7
      }
    }
  }
  spawn(id:string,k:EnemyKind,x:number,z:number,faction:string){
    const e=new Enemy(id,k,this.g.world.land.at(x,z),this.random(),faction)
    this.enemies.push(e)
    return e
  }
  summonBoss(){
    const g=this.g
    if(this.boss||g.has('harrow'))return
    const b=this.boss=this.spawn('harrow','warden',-112,-788,'boss')
    b.pos.y+=20;b.cd=2.23;b.special=3.74;b.memory=15;b.isAlert=true;b.target.copy(g.p.eye)
    if(g.p.riding)g.mount()
    g.toast('The Harrow','Break its core to reach the Meridian','alert')
    g.radio('kite','The Harrow is awake. Use your jets when its shockwave reaches you.')
    g.sound('boss')
    g.effect('pulse',b.pos,0xff7559,3)
  }
  get anchors(){return this.enemies.filter(e=>e.alive&&e.anchor)}
  private raiseBarrier(e:Enemy,phase:number){
    const g=this.g
    e.bossPhase=phase;e.anchored=true;e.absorbed=.3
    e.burst=0;e.wind=0;e.cd=2.84;e.special=1.2
    const quantity=phase-(g.settings.difficulty==='story'?1:0)
    for(let i=0;i<quantity;i++){
      const a=i*TAU/quantity+phase*.58
      const link=this.spawn('harrow-'+phase+'-'+i,i===0?'scout':i===1?'dart':'medic',e.pos.x+cos(a)*14,e.pos.z+sin(a)*14,'boss')
      link.pos.y=max(link.pos.y+2,e.pos.y-.8+i*.36)
      link.isAlert=true;link.memory=20;link.target.copy(g.p.eye);link.anchor=true
      link.cd+=i*.7
      g.effect('pulse',link.pos,0x9a94ff,.77)
    }
    g.toast('Harrow • Phase '+phase,'Disable the linked drones to break its shield','alert')
    if(phase===2)g.radio('kite','The drones are sharing power. Break the violet links to expose the Harrow.')
    g.sound('boss')
    g.effect('pulse',e.pos,0x8a8dff,2.24)
  }
  purge(faction:string){
    this.enemies=this.enemies.filter(e=>e.faction!==faction)
    this.bullets=this.bullets.filter(b=>b.owner.faction!==faction)
    if(faction==='boss'){this.boss=undefined;this.novas=[]}
  }
  living(faction:string){return this.enemies.filter(e=>e.alive&&e.faction===faction)}
  // Camera selection is followed by a muzzle-to-impact trace, so a shoulder
  // camera cannot send an arc directly through nearby cover.
  pick(origin:V3,dir:V3,reach:number,help:number):Target{
    const g=this.g
    const wall=g.world.trace(origin,dir,reach,.0,true)
    let nearest=wall.dist,enemy:Enemy|undefined
    let proper=Infinity
    for(const e of this.enemies){
      if(!e.alive||e.pos.distanceToSquared(origin)>sq(reach+5))continue
      const extra=help*min(1.35,e.pos.distanceTo(origin)*.014)
      const hit=sphereCast(origin,dir,e.pos,e.radius+extra)
      if(hit<nearest){
        nearest=hit;enemy=e
        proper=sphereCast(origin,dir,e.pos,e.radius)
      }
    }
    let point=origin.clone().addScaledVector(dir,nearest)
    let weak=false
    if(enemy){
      if(proper===Infinity)point.lerp(enemy.pos,.61)
      const delta=enemy.pos.clone().sub(origin)
      const offset=delta.addScaledVector(dir,-delta.dot(dir)).length()
      weak=offset<enemy.radius*.37
    }
    return {point,range:nearest,enemy,prop:enemy?undefined:wall.prop,weak}
  }
  getTarget(){
    const g=this.g,c=g.camera
    return this.target=this.pick(c.pos,c.dir,EMITTERS[g.p.weapon].range,g.settings.assist?1:0)
  }
  trigger(q:Command){
    const g=this.g,p=g.p
    if(q.slot!==-1){
      const unlocked=g.has('iona')?3:1
      const slot=q.slot<0?(p.weapon+(q.slot===-2?1:unlocked-1))%unlocked:q.slot
      if(slot<unlocked){
        if(p.weapon!==slot){p.weapon=slot;g.sound('ui',undefined,.81);p.shot=max(p.shot,.15)}
      }else g.toast('Mode offline','Find the engineer in Haven','info')
    }
    const mode=EMITTERS[p.weapon],cap=g.capacity
    if(p.reload>0)return
    if(q.pressed.has('KeyR')&&p.charge<cap){
      this.reload(false);return
    }
    if(!q.fire||p.shot>0||p.riding||p.dashTime>.087)return
    if(p.charge<mode.draw){this.reload(true);return}
    p.charge-=mode.draw;p.shot=mode.recovery;p.attack=1.01
    p.recoil=p.weapon===0?.51:1;p.shake=max(p.shake,p.weapon===0?.088:.282)
    g.sound(p.weapon===0?'pulse':p.weapon===1?'prism':'lance',undefined,.95+this.random()*.117)
    const c=g.camera
    const barrel=p.eye.clone().addScaledVector(c.dir,.52).addScaledVector(right(c.yaw),.351)
    barrel.y-=.084
    const toBarrel=barrel.clone().sub(p.eye)
    const muzzleDistance=toBarrel.length()
    const cover=g.world.trace(p.eye,toBarrel.normalize(),muzzleDistance,.035,true)
    if(cover.dist<muzzleDistance)barrel.copy(p.eye).addScaledVector(toBarrel,max(0,cover.dist-.072))
    let all=0,crit=false,lastEnemy:Enemy|undefined
    for(let i=0;i<mode.pellets;i++){
      const spread=i===0?0:(i/8)**.57*(p.aim>.4?.092:.148)
      const randomAngle=i*2.3999+this.random()*.389
      const ray=forward(c.yaw+spread*cos(randomAngle),c.pitch+spread*sin(randomAngle))
      const t=this.pick(c.pos,ray,mode.range,g.settings.assist&&i===0?1:0)
      const delta=t.point.clone().sub(barrel),length=delta.length();delta.normalize()
      const obstruction=g.world.trace(barrel,delta,length,.024,true)
      if(obstruction.dist<length-.061&&(t.enemy||obstruction.prop!==t.prop)){
        t.enemy=undefined;t.weak=false;t.prop=obstruction.prop
        t.point.copy(barrel).addScaledVector(delta,obstruction.dist)
        t.range=obstruction.dist
      }
      const damage=mode.damage*(1+g.levels.output*.14)*(t.weak?1.46:1)
      g.stats.shots++
      if(t.enemy){
        const pre=t.enemy.hp
        this.damageEnemy(t.enemy,damage,t.weak,false)
        g.stats.hits++
        if(pre>t.enemy.hp){all+=pre-t.enemy.hp;crit||=t.weak;lastEnemy=t.enemy}
      }else if(t.prop?.maxHp)this.damageProp(t.prop,damage*1.46)
      const impact=t.range<mode.range-.01
      g.events.push({type:'trace',a:barrel.clone(),b:t.point.clone(),color:mode.color,strength:p.weapon===1?.48:p.weapon===2?1.9:1,hostile:false})
      if(impact)g.effect(t.point.y<.1?'spray':'impact',t.point,mode.color,p.weapon===1?.36:.7,delta)
      if(p.weapon===2&&impact)this.blast(t.point,4.5,48,mode.color,t.enemy)
    }
    if(lastEnemy&&all>0)g.events.push({type:'popup',pos:lastEnemy.pos.clone().add(vec(0,lastEnemy.radius,0)),value:Math.ceil(all),crit})
    for(const e of this.enemies){
      if(!e.alive||dist(e.pos,p.pos)>77)continue
      e.target.copy(p.pos);e.memory=max(e.memory,3.7)
    }
    if(p.charge<mode.draw)this.reload(true)
  }
  reload(over:boolean) {
    const p=this.g.p
    p.reload=over?1.71:1.13;p.overheat=over
    this.g.sound('hiss')
  }
  damageProp(p:Prop,power:number){
    if(!p.maxHp||p.dead)return
    const g=this.g
    p.hp-=power;p.hit=g.clock+.091
    this.mark=.13
    g.sound('hit',p.pos,.87,.67)
    if(p.hp>0)return
    p.dead=true;g.broken.add(p.id)
    const center=p.pos.clone().add(vec(0,Math.min(p.height*.53,3),0))
    const crystal=p.kind==='shard'
    const explosive=['cell','core','pylon'].includes(p.kind)
    g.effect('chip',center,crystal?0x4dfbfd:explosive?0xf37325:0x989a93,clamp(p.size*p.height*.43,.69,2.01))
    if(explosive)this.blast(center,p.kind==='core'?9.84:7.92,p.kind==='cell'?105:138,0xff8521)
    else g.sound('drop',center,.84)
    if(crystal||p.kind==='crate'||p.kind==='cargo'){
      const gain=crystal?9:p.kind==='cargo'?18:12
      if(crystal)g.stats.mined++;else g.stats.crates++
      g.reward(gain,crystal?'Fractured prism':'Salvage recovered')
      if(p.kind==='crate'&&g.p.patches<3){
        g.p.patches++;g.toast('Repair patch +1',g.p.patches+' / 3 stored','loot')
      }
    }
    if(p.kind==='core'){
      g.complete(p.id)
      g.reward(25,'Condenser offline')
    }
  }
  blast(center:V3,r:number,power:number,color:number,ignore?:Enemy){
    const g=this.g
    g.effect('blast',center,color,r/6)
    g.sound('explosion',center,.87+this.random()*.221)
    const range=g.p.eye.distanceTo(center)
    g.p.shake=max(g.p.shake,clamp(1.-range/33)*.78)
    if(range<r&&!ignore&&color!==EMITTERS[2].color){
      g.hurt(power*.31*(1.-range/r),center)
      g.p.velocity.addScaledVector(g.p.eye.clone().sub(center).normalize(),8*(1-range/r))
      g.p.velocity.y=max(g.p.velocity.y,3.4)
    }
    for(const e of this.enemies){
      const d=e.pos.distanceTo(center)-e.radius
      if(e.alive&&e!==ignore&&d<r){
        this.damageEnemy(e,power*(1.-.72*clamp(d/r)))
        e.velocity.addScaledVector(e.pos.clone().sub(center).normalize(),9)
      }
    }
    for(const p of g.world.near(center.x,center.z)){
      if(!p.maxHp||p.dead)continue
      const d=dist(center,p.pos)
      if(d<r&&abs(center.y-p.pos.y)<r+1)this.damageProp(p,power*(1.-.73*d/r))
    }
  }
  damageEnemy(e:Enemy,power:number,weak=false,popup=true){
    if(!e.alive)return
    const g=this.g
    const hp=e.hp
    if(e.anchored){
      if(e.absorbed<=0)g.sound('hitShield',e.pos,.84,.8)
      e.absorbed=.17;return
    }
    const limit=e===this.boss?e.stats.hp*(3-e.bossPhase)/3:0
    e.hp=max(e.hp-power,limit)
    if(e===this.boss&&e.bossPhase<3&&e.hp===limit)this.raiseBarrier(e,e.bossPhase+1)
    g.stats.damage+=hp-e.hp
    e.hurt=.111;e.isAlert=true;e.memory=9;e.target.copy(g.p.eye)
    if(!e.anchored)e.cd=min(e.cd,1.12)
    if(e.brain!=='winding'&&e.burst===0&&this.random()<.18&&e.kind==='scout'){
      e.dodge=.49;e.turnSide*=-1
    }
    this.mark=.148;this.crit=weak
    if(popup)g.events.push({type:'popup',pos:e.pos.clone(),value:Math.ceil(power),crit:weak})
    if(e.hp>0){
      if(this.cooldown<=0){g.sound('hit',undefined,weak?1.24:1);this.cooldown=.08}
      return
    }
    e.alive=false;this.killed=.267
    if(e.anchor&&!this.anchors.length&&this.boss){
      this.boss.anchored=false;this.boss.stun=1.39
      this.boss.burst=0;this.boss.wind=0;this.boss.cd=1.8
      g.toast('Link severed','The Harrow’s core is exposed','alert')
      g.effect('blast',this.boss.pos,0xa0cbff,1.66);g.sound('vault')
    }
    const paid=g.cleared.has(e.id)
    g.cleared.add(e.id)
    g.stats.kills++
    g.effect('chip',e.pos,0x56585b,e.size)
    g.effect('blast',e.pos,0xff7943,e.size)
    g.sound('kill',e.pos);g.sound('explosion',e.pos,.96,.7)
    if(!paid)g.reward(e.kind==='warden'?185:e.kind==='forge'?27:11,e.stats.name+' disabled')
    if(e===this.boss){
      g.complete('harrow')
      this.purge('boss')
      g.complete('point-safe')
      g.radio('iona','It’s quiet up here. The Meridian is yours, pilot. Make the call.')
    }
  }
  pulse(){
    const g=this.g,p=g.p
    if(p.pulseCD>0){g.toast('Pulse recharging',Math.ceil(p.pulseCD)+' seconds remaining','info');return}
    p.pulseCD=11-g.levels.shock*2
    g.scanCenter.copy(p.pos);g.scanTime=g.clock;g.sound('pulseScan')
    g.effect('pulse',p.pos,0x67f8ff,1.42)
    p.shake=.143
    for (const e of this.enemies){
      if(e.alive&&p.pos.distanceTo(e.pos)<27){
        e.stun=e.kind==='warden'?.48:2.86
        e.burst=0;e.wind=0
        this.damageEnemy(e,23)
        g.effect('sparks',e.pos,0x34e7ff,1.28)
      }
    }
    this.bullets=this.bullets.filter(b=>b.pos.distanceToSquared(p.eye)>27*27)
    g.story.tryScan()
  }
  ram(){
    const g=this.g,p=g.p,dir=p.velocity.clone().normalize()
    const bow=p.pos.clone().add(vec(0,.51,0)).addScaledVector(dir,1.22)
    const force=(p.speed-12)*2.9
    let collision=false
    for(const e of this.enemies){
      if(!e.alive||e.kind==='warden'||e.pos.distanceToSquared(bow)>sq(1.21+e.radius))continue
      e.stun=.62
      this.damageEnemy(e,force)
      e.velocity.addScaledVector(dir,14)
      collision=true
    }
    const contact=g.world.trace(bow,dir,1.27,.61)
    if(contact.prop?.maxHp&&contact.prop.height<4.6){
      this.damageProp(contact.prop,force)
      collision=true
    }
    if(collision){
      g.effect('sparks',bow,0x66fdff,1.01)
      p.shake=.26;p.velocity.multiplyScalar(.79);p.velocity.y+=2.1
      this.previousRam=g.clock
    }
  }
  update(q:Command,dt:number){
    const g=this.g,p=g.p
    this.mark=max(0,this.mark-dt);this.killed=max(0,this.killed-dt);this.cooldown-=dt
    if(p.reload>0){
      p.reload=max(0,p.reload-dt)
      if(p.reload===0){p.charge=g.capacity;p.overheat=false;g.sound('ready')}
    }
    if(q.pressed.has('KeyQ'))this.pulse()
    if(p.riding&&p.speed>22&&g.clock-this.previousRam>.38&&!g.story.race)this.ram()
    this.trigger(q)
    this.danger=0
    for(const e of this.enemies)if(e.alive){
      const d2=e.pos.distanceToSquared(p.pos)
      e.active=d2<sq(228)
      if(d2>sq(172)&&e.kind!=='warden'){
        if(e.isAlert){e.pos.copy(e.home);e.pos.y+=4;e.isAlert=false;e.wind=0;e.burst=0;e.memory=0;e.visible=false;e.velocity.set(0,0,0)}
        continue
      }
      this.think(e,sqrt(d2),dt)
      if(e.isAlert&&d2<sq(84))this.danger++
    }
    this.projectiles(dt)
    this.getTarget()
  }
  private think(e:Enemy,d:number,dt:number){
    const g=this.g,p=g.p,land=g.world.land
    const boss=e.kind==='warden',brute=e.kind==='forge',dart=e.kind==='dart'
    const t=g.clock,eye=p.eye
    e.cd-=dt;e.hurt=max(0,e.hurt-dt);e.evadeCD-=dt;e.absorbed-=dt;e.stun-=dt;e.memory-=dt;e.think-=dt;e.dodge-=dt;e.shot-=dt;e.dash-=dt;e.time+=dt
    const sense=boss?113:brute?56:45
    const range=p.crouch>.5&&!p.riding&&p.speed<4&&!boss&&!e.anchor?26:sense
    if(e.think<=0){
      e.think=.14+this.random()*.11
      e.visible=d<(e.isAlert?range*1.68:range)&&g.world.clear(e.pos,eye,.08)
      if(e.visible){
        e.memory=boss?18:6.41;e.target.copy(eye)
        if(!e.isAlert&&this.danger===0&&d<45)g.sound('alarm',e.pos,.84,.67)
        for(const ally of this.enemies){
          if(ally===e||ally.isAlert||!ally.alive||ally.pos.distanceToSquared(e.pos)>sq(23))continue
          ally.memory=3;ally.target.copy(eye)
        }
      }
      // Flank only after the pilot has held a bead on this machine. The
      // cooldown prevents endless evasion while the emitter is recharging.
      if(!boss&&!brute&&!dart&&e.faction!=='tutorial'&&e.visible&&this.target.enemy===e&&
          p.wield>.7&&e.evadeCD<=0&&e.wind<=0&&e.burst===0&&g.settings.difficulty!=='story'){
        e.evadeCD=3.6+this.random()*2.1
        e.dodge=.37+this.random()*.26
        e.turnSide=sin(e.phase+g.clock)>0?1:-1
      }
      if(e.kind==='medic')e.ally=this.enemies.find(a=>a!==e&&!a.anchored&&a.alive&&a.hp<a.stats.hp*.79&&a.pos.distanceToSquared(e.pos)<sq(28)&&g.world.clear(a.pos,e.pos))
    }
    if((e.anchor||boss)&&dist(p.pos,{x:-112,z:-782})<112){
      e.memory=max(2,e.memory)
      if(d>64)e.target.copy(p.eye)
    }
    const alerted=e.memory>0||e.visible
    e.isAlert=alerted
    if(e.stun>0){
      e.brain='stunned';e.velocity.multiplyScalar(Math.exp(-dt*5));e.roll=sin(t*34)*.38
      e.pos.y=max(land.height(e.pos.x,e.pos.z)+e.radius,e.pos.y-2.04*dt)
      return
    }
    const anchor=e.target
    let orbiting=0
    let preferred=e.stats.range
    const mode=e.brain
    let lift=boss?10:brute?4:dart?2.2:3.7
    if(!alerted){
      e.brain='patrol'
      const a=t*.16+e.phase
      e.goal.copy(e.home);e.goal.x+=8.3*sin(a);e.goal.z+=6.73*cos(a*1.17)
      e.burst=0;e.wind=0
    }else{
      let dx=anchor.x-e.pos.x,dz=anchor.z-e.pos.z
      const horiz=max(.1,Math.hypot(dx,dz))
      dx/=horiz;dz/=horiz
      e.brain=e.visible?'pursuit':'search'
      if(e.ally&&e.ally.alive&&e.ally.hp<e.ally.stats.hp&&e.ally.pos.distanceToSquared(e.pos)<sq(28)){
        e.brain='repair'
        e.ally.hp=min(e.ally.stats.hp,e.ally.hp+8.8*dt)
        preferred=29;lift+=3
      }
      if(!e.visible&&e.memory>0){lift+=4.23;preferred=5}
      if(d<preferred*1.34&&e.brain!=='repair')e.brain='orbit'
      orbiting=(dart?1.75:8.39)*e.turnSide*(.43+.57*cos(t*1.08+e.phase))
      if(!e.visible&&e.memory>0)orbiting+=e.turnSide*min(11,2+e.stuck*6)
      e.goal.set(anchor.x-dx*preferred-dz*orbiting,anchor.y,anchor.z-dz*preferred+dx*orbiting)
      if(d<preferred*.63)e.brain='evade'
      if(e.dodge>0){
        e.brain='evade'
        e.goal.x=e.pos.x-dz*e.turnSide*22;e.goal.z=e.pos.z+dx*e.turnSide*22
        lift+=1.81
      }
      if(e.cd<=0&&e.burst===0&&e.wind<=0&&e.visible&&d<(dart?14:boss?84:brute?54:43)&&e.brain!=='repair'){
        e.wind=e.stats.wind*(g.settings.difficulty==='story'?1.32:1)
        e.locked.copy(eye)
        if(d<27)g.sound('alarm',e.pos,boss?.62:dart?1.13:.97,.32)
      }
      if(e.wind>0){
        e.brain='winding';e.wind=max(0,e.wind-dt)
        if(e.wind>.26)e.locked.copy(eye)
        if(e.wind===0){
          e.burst=e.stats.shots+(boss?e.bossPhase:0);e.shot=0
          if(dart)e.dash=.38
        }
      }
      if(e.burst>0&&e.shot<=0){
        e.brain='attack'
        e.burst--;e.shot=boss?.143:.228
        this.shoot(e)
        if(e.burst===0){
          e.cd=e.stats.cooldown*(.87+this.random()*.34)*(boss?1.14-.137*e.bossPhase:1)*(g.settings.difficulty==='veteran'?.75:1)
          e.turnSide*=-1
        }
      }
      if(boss)this.bossThink(e,dt)
    }
    if(boss||e.anchor){
      const r=boss?33:46
      const d=dist(e.goal,{x:-112,z:-782})
      if(d>r){
        e.goal.x=-112+(e.goal.x+112)*r/d
        e.goal.z=-782+(e.goal.z+782)*r/d
      }
    }
    const vx=e.goal.x-e.pos.x,vz=e.goal.z-e.pos.z,mag=max(.1,Math.hypot(vx,vz))
    const rate=e.stats.speed*(e.dodge>0?1.61:(!alerted?.48:e.wind>0?.17:1))
    const k=min(rate/mag,1.78)
    let tx=vx*k,tz=vz*k
    // Local separation makes simultaneous attackers choose different lanes.
    if(alerted&&e.wind<=0&&e.dash<=0){
      for(const a of this.enemies){
        if(a===e||!a.alive||!a.active)continue
        const x=e.pos.x-a.pos.x,z=e.pos.z-a.pos.z
        const r=e.radius+a.radius+2.1
        if(abs(x)>r||abs(z)>r||abs(e.pos.y-a.pos.y)>r)continue
        const len=max(.01,Math.hypot(x,z))
        const strength=max(0,r-len)*1.94/len
        tx+=x*strength;tz+=z*strength
      }
    }
    e.stuck=alerted&&mag>4.1&&e.wind<=0&&e.velocity.lengthSq()<1.14?e.stuck+dt:max(0,e.stuck-2*dt)
    if(e.stuck>1.7){e.turnSide*=-1;e.stuck=.38;e.dodge=.6}
    const ahead=land.height(e.pos.x+tx*.62,e.pos.z+tz*.62)
    const base=land.height(e.pos.x,e.pos.z)
    let ty=max(base,ahead,0)+lift+sin(t*1.88+e.phase)*.712
    if(alerted)ty=max(ty,min(anchor.y+lift*.62, max(base,0)+23))+min(7,e.stuck*6)
    // Probe the intended lane, climb above a low obstacle or bank around a tower.
    if(alerted||d<65){
      const probe=vec(tx,0,tz).normalize()
      const obstruction=g.world.trace(e.pos,probe,4.86,e.radius*.56)
      if(obstruction.dist<4.16){
        const top=obstruction.prop?.top??ty
        if(top-e.pos.y<7)ty=max(ty,top+e.radius+1.17)
        else{const prev=tx;tx=tz*e.turnSide;tz=-prev*e.turnSide}
      }
    }
    if(e.dash>0){
      const dir=e.locked.clone().sub(e.pos).normalize()
      tx=dir.x*28;tz=dir.z*28;ty=e.locked.y
    }
    const oldY=e.pos.y
    e.velocity.x=damp(e.velocity.x,tx,4.21,dt);e.velocity.z=damp(e.velocity.z,tz,4.21,dt)
    e.velocity.y=damp(e.velocity.y,clamp((ty-e.pos.y)*2.68,-15,14),4.71,dt)
    e.pos.addScaledVector(e.velocity,dt)
    const body=e.pos.clone();body.y-=e.radius*.61
    const floorY=g.world.resolve(body,e.velocity,e.radius*.57,e.radius*1.34,.36,oldY-e.radius*.57)
    e.pos.x=body.x;e.pos.z=body.z;e.pos.y=max(e.pos.y,max(0,floorY)+e.radius+.27)
    e.yaw=turn(e.yaw,alerted?bearing(e.pos,anchor):atanHeading(e.velocity),5.32,dt)
    e.roll=damp(e.roll,.057*(e.velocity.x*cos(e.yaw)+e.velocity.z*sin(e.yaw)),5.07,dt)
  }
  private shoot(e:Enemy){
    const g=this.g,h=e.stats,k=e.kind
    const target=e.burst===h.shots-1?e.locked.clone():g.p.eye.clone()
    const speed=k==='warden'?36:k==='forge'?26:k==='dart'?35:24
    const lead=min(target.distanceTo(e.pos)/speed,.75)
    if(k!=='dart')target.addScaledVector(g.p.velocity,lead*(g.settings.difficulty==='veteran'?.91:g.settings.difficulty==='story'?.36:.64))
    const drift=k==='dart'?.008:k==='warden'?.027:.017
    const v=target.sub(e.pos).normalize()
    v.x+=(this.random()-.5)*drift
    v.y+=(this.random()-.5)*drift
    const pos=e.pos.clone().addScaledVector(v,e.radius*.77)
    this.bullets.push({pos,vel:v.multiplyScalar(speed),owner:e,life:3.4,power:h.power,kind:k,rad:k==='warden'?.53:k==='forge'?.41:.221})
    g.sound('hostile',pos,k==='warden'?.64:.9+this.random()*.31,.79)
  }
  private bossThink(e:Enemy,dt:number){
    const g=this.g
    const phase=e.bossPhase
    e.special-=dt
    if(e.special<=0){
      const ring=this.novas.length===0&&this.counter++%2===0
      if(ring){
        this.novas.push({pos:g.world.land.at(e.pos.x,e.pos.z,.14),age:0,delay:1.16,range:89,hit:false,kind:'ring'})
        g.toast('Shockwave','Jump or boost over the wave','alert')
      }else{
        for(let i=0;i<phase+1;i++){
          const p=g.p.pos.clone().addScaledVector(g.p.velocity,i*.28)
          this.novas.push({pos:g.world.land.at(p.x,p.z,.12),age:0,delay:1.361+.336*i,range:5.87,hit:false,kind:'strike'})
        }
        g.toast('Orbital strike','Clear the marked ground','alert')
      }
      e.special=9-phase*.91
      g.sound('alarm',undefined,.62)
    }
  }
  private projectiles(dt:number){
    const g=this.g,p=g.p
    for(let i=this.bullets.length-1;i>=0;i--){
      const b=this.bullets[i]
      b.life-=dt
      const speed=b.vel.length()
      const range=speed*dt
      const dir=b.vel.clone().multiplyScalar(1/speed)
      const obstacle=g.world.trace(b.pos,dir,range,b.rad*.31,true)
      const target=p.pos.clone();target.y+=p.riding?1.01:.997
      const hit=min(sphereCast(b.pos,dir,p.eye,b.rad+.413),sphereCast(b.pos,dir,target,b.rad+.581),sphereCast(b.pos,dir,target.add(vec(0,-.61,0)),b.rad+.414))
      if(hit<=obstacle.dist)g.hurt(b.power,b.owner.pos)
      else if(obstacle.dist<range&&obstacle.prop?.maxHp)this.damageProp(obstacle.prop,b.power*.75)
      b.pos.addScaledVector(dir,min(obstacle.dist,hit))
      if(b.life<=0||hit<=obstacle.dist||obstacle.dist<range){
        g.effect('impact',b.pos,0xff5e19,.57,dir)
        this.bullets.splice(i,1)
      }
    }
    for(let i=this.novas.length-1;i>=0;i--){
      const n=this.novas[i];n.age+=dt
      const time=n.age-n.delay,ring=n.kind==='ring'
      if(time>=0){
        if(!ring&&!n.hit){g.effect('blast',n.pos,0xff4415,1.13);g.sound('explosion',n.pos)}
        if(!n.hit&&abs(dist(n.pos,p.pos)-(ring?time*29:0))<(ring?1.456:n.range)&&p.pos.y-n.pos.y<(ring?1.68:8)){
          g.hurt(ring?27:31,n.pos);n.hit=true
        }
        if(!ring)n.hit=true
        if(time>(ring?3.22:.32))this.novas.splice(i,1)
      }
    }
  }
}
function atanHeading(v:V3){return Math.atan2(v.x,-v.z)}
