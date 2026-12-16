import { clamp, min, max, abs, sin, cos, atan2, sqrt, vec, forward, right, damp, wrap, turn, mix, smooth, PI, TAU, type V3 } from '../core/math'
import { BOUNDARY } from '../world/land'
import { seaLevel } from '../world/sea'
import { idlePose } from '../actors/pose'
import { windState } from '../world/weather'
import type { Command } from '../core/input'
import type { Game } from './game'
import type { Save } from './profile'

export function createPlayer(s:Save){
  return {
    ...idlePose(vec().fromArray(s.pos)),yaw:s.yaw,facing:s.yaw,pitch:s.pitch??-.089,
    hp:clamp(s.hp,1,100),shield:s.shield,patches:s.patches,alloy:s.alloy,damageDelay:0,
    charge:100,weapon:s.weapon,reload:0,shot:0,overheat:false,heat:0,
    dashCD:0,dashTime:0,dashVector:vec(),pulseCD:0,energy:s.energy??100,jetLock:false,airTime:0,grace:.12,jumpBuffer:0,
    riding:s.riding,ride:s.riding?1:0,engine:0,bank:0,coast:0,slide:0,slideCD:0,
    groundY:0,speed:0,step:0,hit:0,invulnerable:1,flash:0,hitAngle:0,attack:0,patchCD:0,
    first:s.first??false,fovKick:0,shake:0,aimRecover:0,eye:vec(),smoothedY:s.pos[1],water:false,
    dashReady:false,fieldTime:0,low:false,boom:0
  }
}
export type Player=ReturnType<typeof createPlayer>

function moveSkimmer(g:Game,q:Command,dt:number){
  const p=g.p,land=g.world.land,v=p.velocity,loc=p.pos
  const boost=q.sprint&&q.z>.1&&p.energy>0&&!p.jetLock
  const throttle=clamp(q.z,-.49,1)
  const maxSpeed=boost?55+8*g.levels.drive:32+g.levels.drive*2
  const speedRatio=clamp(p.speed/29)
  p.engine=damp(p.engine,abs(throttle)*(boost?1:.72),6,dt)
  const slip=wrap(p.yaw-p.facing)
  p.facing=turn(p.facing,p.yaw+(q.x*.41*(1.-abs(q.z)*.16)),4.73,dt)
  p.bank=damp(p.bank,clamp(-slip*.81-q.x*.285,-.71,.71),5.4,dt)
  const f=forward(p.facing)
  const steering=q.x*(1.-abs(q.z))*.62*maxSpeed
  const lateral=right(p.facing)
  const k=q.crouch?9.1:throttle===0?1.64:3.29
  const target=q.crouch?0:maxSpeed*throttle
  v.x=damp(v.x,f.x*target+lateral.x*steering,k,dt)
  v.z=damp(v.z,f.z*target+lateral.z*steering,k,dt)
  const lifting=q.space&&p.energy>0&&!p.jetLock
  if(boost||lifting)p.energy=max(0,p.energy-dt*((boost?16.5:0)+(lifting?24:0)))
  else if(!q.space||p.jetLock)p.energy=min(100,p.energy+dt*17.3)
  if(p.energy<=0)p.jetLock=true
  if(p.jetLock&&p.energy>25&&!q.space)p.jetLock=false
  const storm=g.weather.storm
  const water=seaLevel(loc.x,loc.z,g.clock,storm)
  const h=land.height(loc.x,loc.z)
  const ahead=land.height(loc.x+v.x*.143,loc.z+v.z*.143)
  const hover=max(water,h,min(ahead,h+5.6))+.91+speedRatio*.25
  const err=hover-loc.y
  // Hover suspension controls ground clearance. A deliberate lift overrides
  // the downforce, letting the pilot clear trees and the lips of sea cliffs.
  const lift=14*smooth(-22,-14,err)
  const want=max(lifting?lift:-23,clamp(8.43*err,-19,35))
  v.y=damp(v.y,want,err>0?18.6:lifting?6.8:5.7,dt)
  const oldY=loc.y
  loc.addScaledVector(v,dt)
  const floor=g.world.resolve(loc,v,.83,1.796,.85,oldY)
  if(loc.y<floor+.813){
    loc.y=floor+.813
    v.y=max(0,v.y)
  }
  p.water=h<0;p.groundY=floor;p.onGround=false;p.swim=false
  p.jet=damp(p.jet,0,9,dt)
  if(Math.hypot(v.x,v.z)<p.speed-12&&p.speed>21){
    g.sound('land',loc,.68,.84);p.shake=max(p.shake,.24)
    g.effect('sparks',loc,0xffae53,.43)
  }
  if(boost&&p.coast<.1)g.sound('boost',undefined,.71,.9)
  p.coast=boost?1:0
}

function moveSuit(g:Game,q:Command,dt:number){
  const p=g.p,v=p.velocity,loc=p.pos,land=g.world.land
  const prevY=loc.y
  const f=forward(p.yaw),r=right(p.yaw)
  const input=f.multiplyScalar(q.z).addScaledVector(r,q.x)
  const amount=min(1,input.length())
  input.normalize()
  const wasGrounded=p.onGround,wasWater=p.swim
  const crouch=q.crouch&&p.onGround
  const sprint=(g.settings.autoSprint?!q.sprint:q.sprint)&&!q.aim&&!crouch
  p.crouch=damp(p.crouch,crouch?1:0,12,dt)
  const held=q.space
  if(q.pressed.has('Space'))p.jumpBuffer=.156
  else p.jumpBuffer=max(0,p.jumpBuffer-dt)
  if(p.onGround||p.swim)p.grace=.119
  else p.grace=max(0,p.grace-dt)
  if(p.onGround&&q.pressed.has('KeyC')&&p.speed>7&&p.slideCD<=0){
    p.slide=.54;p.slideCD=1.27;v.multiplyScalar(1.36);g.sound('hiss',loc,.55)
  }
  if(p.jumpBuffer>0&&p.grace>0){
    p.swim=false
    p.jumpBuffer=0;p.grace=0;p.onGround=false;p.airTime=0
    v.y=wasWater?6.01:7.56
    p.slide=0
    g.sound('jump',loc)
    g.effect(wasWater?'spray':'dust',loc,wasWater?0xaaf2ff:0xc6ac84,.71)
  }
  const flying=held&&!p.onGround&&p.airTime>.154&&p.energy>0&&!p.jetLock
  if(flying){
    if(p.jet<.18)g.sound('boost',undefined,1,.84)
    p.energy=max(0,p.energy-dt*100/(3.9+1.2*g.levels.thrust))
    if(p.energy===0)p.jetLock=true
  }else{
    if(!held||p.swim||p.onGround){
      p.energy=min(100,p.energy+(p.swim||p.onGround?31:9)*dt)
      if(p.energy>=12)p.jetLock=false
    }
  }
  p.jet=damp(p.jet,flying?1:0,flying?13:8.5,dt)
  if(q.pressed.has('KeyF')&&p.dashCD<=0){
    p.dashCD=1.72;p.dashTime=.197
    p.dashVector.copy(amount>.15?input:forward(p.yaw))
    p.invulnerable=max(.244,p.invulnerable);p.shake=.132
    g.sound('dash');g.effect('sparks',loc.clone().add(vec(0,.86,0)),0x74fdff,.83)
  }
  let speed=p.swim?5.7:crouch?3.3:q.aim?3.88:sprint?10.9:6.17
  if(flying)speed=sprint?22.3:14.2
  let accel=wasGrounded?14.7:flying?5.2:p.swim?5.9:amount>0?3.86:1.45
  if(p.slide>0){speed=11;accel=2.5}
  if(p.dashTime>0){
    v.x=p.dashVector.x*28;v.z=p.dashVector.z*28
    v.y=max(v.y,0)
  }else{
    v.x=damp(v.x,input.x*speed*amount,accel,dt)
    v.z=damp(v.z,input.z*speed*amount,accel,dt)
  }
  if(flying){
    const lift=q.crouch?-8:mix(11.7,5.1,clamp(-p.pitch*1.9)*amount)
    v.y=damp(v.y,lift,4.35,dt)
  }else v.y=max(-46,v.y-(q.crouch?38:20.51)*dt)
  const water=seaLevel(loc.x,loc.z,g.clock,g.weather.storm)
  const h=land.height(loc.x,loc.z)
  if(p.swim&&!flying){
    v.y=damp(v.y,(water-.88-loc.y)*7,12,dt)
  }
  const frontH=land.height(loc.x+v.x*dt,loc.z+v.z*dt)
  const rise=frontH-h
  const planarDistance=Math.hypot(v.x,v.z)*dt
  if(rise>planarDistance*1.21&&loc.y<h+.19&&v.y<.5&&!flying){
    const n=land.normal(loc.x,loc.z,.38)
    n.y=0;n.normalize()
    const toward=v.dot(n)
    if(toward<0)v.addScaledVector(n,-toward)
    v.addScaledVector(n,dt*5)
  }
  loc.addScaledVector(v,dt)
  const floor=g.world.resolve(loc,v,.348,1.836-p.crouch*.421,wasGrounded?.398:.067,prevY)
  p.groundY=floor
  const grounded=loc.y<=floor+.002||(wasGrounded&&v.y<=0&&loc.y-floor<min(.413,.082+planarDistance*.977))
  p.swim=floor<water-.804&&loc.y<water-.428&&v.y<2.971&&!flying
  p.water=floor<water+.16
  if(p.swim){
    if(!wasWater){
      g.effect('spray',loc.clone().setY(water),0x95e7fb,1.3)
      g.sound('splash',loc)
    }
    loc.y=max(loc.y,water-1.19)
    v.y=max(-3.1,v.y)
  }
  p.onGround=grounded&&!p.swim
  if(p.onGround){
    if(!wasGrounded&&v.y<-4.54&&!wasWater){
      p.landImpact=clamp(-v.y/24)
      p.shake=max(p.shake,p.landImpact*.263)
      g.sound(p.water?'splash':'land',loc,1,p.landImpact)
      g.effect(p.water?'spray':'landing',loc,p.water?0x88daff:0xd9c996,p.landImpact)
      if(v.y<-28&&p.energy>8){p.energy-=8;g.effect('sparks',loc,0x5beafe,.87)}
      else if(v.y<-32&&p.energy<8)g.hurt(18)
    }
    loc.y=floor
    if(v.y<0)v.y=0
    p.airTime=0
  }else p.airTime+=dt
  if(q.aim||q.fire||p.attack>.18||flying||p.first)p.facing=turn(p.facing,p.yaw,24,dt)
  else if(amount>.13)p.facing=turn(p.facing,atan2(input.x,-input.z),14.5,dt)
  else if(abs(wrap(p.yaw-p.facing))>1.79)p.facing=turn(p.facing,p.yaw,3.01,dt)
  p.bank=damp(p.bank,0,7,dt);p.engine=damp(p.engine,0,7,dt)
}

export function motion(g:Game,q:Command,dt:number){
  const p=g.p
  const sens=g.settings.sensitivity*(1-p.aim*.52)
  p.yaw=wrap(p.yaw+q.lookX*sens)
  p.pitch=clamp(p.pitch-q.lookY*sens*(g.settings.invert?-1:1),-1.456,1.334)
  if(q.pressed.has('KeyX')&&!p.riding){p.first=!p.first;g.sound('ui')}
  if(q.pressed.has('KeyV'))g.mount()
  const aim=q.aim&&!p.riding
  p.aim=damp(p.aim,aim?1:0,14.8,dt)
  p.wield=damp(p.wield,!p.riding&&(q.fire||aim||p.attack>0)?1:0,18.6,dt)
  p.ride=damp(p.ride,p.riding?1:0,13.79,dt)
  p.dash=damp(p.dash,p.dashTime>0?1:0,14,dt)
  p.landImpact=damp(p.landImpact,0,8,dt);p.recoil=damp(p.recoil,0,14,dt)
  p.shake=damp(p.shake,0,8,dt);p.hit=damp(p.hit,0,4.7,dt)
  const before=p.pos.clone()
  if(p.riding)moveSkimmer(g,q,dt);else moveSuit(g,q,dt)
  p.pos.x=clamp(p.pos.x,-BOUNDARY,BOUNDARY);p.pos.z=clamp(p.pos.z,-BOUNDARY,BOUNDARY)
  if(max(abs(p.pos.x),abs(p.pos.z))>BOUNDARY-28&&g.edgeDelay<=0){
    g.toast('Beyond local navigation range','Return to the islands','alert');g.edgeDelay=12
  }
  p.speed=Math.hypot(p.velocity.x,p.velocity.z)
  const length=Math.hypot(before.x-p.pos.x,before.z-p.pos.z)
  g.stats.distance+=length
  if(!p.onGround&&!p.riding&&!p.swim)g.stats.flown+=length
  if(p.onGround||p.swim){
    p.stride+=length*(p.swim?1.18:mix(2.18,1.42,clamp((p.speed-3.8)*.143)))
    if(p.speed>.91&&floorCycle(p.stride)!==p.step&&p.slide<.1){
      g.sound(p.water?'splash':'step',p.pos,1+.04*sin(g.clock*13.4),p.swim?.23:.45+.17*clamp(p.speed/12))
      if(p.speed>7||p.water)g.effect(p.water?'spray':'dust',p.pos,p.water?0xafedff:0xbda885,.29)
    }
    p.step=floorCycle(p.stride)
  }
  p.fovKick=damp(p.fovKick,clamp((p.speed-6)*.07)*5.6+(p.coast&&p.riding?5:0)+p.dash*6,6,dt)
  if(abs(p.smoothedY-p.pos.y)>3)p.smoothedY=p.pos.y
  p.smoothedY=damp(p.smoothedY,p.pos.y,p.onGround?15:21,dt)
  positionCamera(g,dt)
}
const floorCycle=(v:number)=>Math.floor((v+.41*PI)/PI)
export function positionCamera(g:Game,dt=0){
  const p=g.p,t=g.clock,settings=g.settings
  const step=p.onGround?clamp(p.speed/6)*settings.sway:0
  const recoil=p.recoil*.009,impact=p.landImpact*.161*settings.sway,shake=p.shake*settings.sway
  const pitch=p.pitch+recoil+shake*.038*sin(55*t)+step*.002*sin(2*p.stride)
  const yaw=p.yaw+shake*.026*cos(t*41.7)
  const fwd=forward(yaw,pitch)
  const first=p.first&&!p.riding
  const side=right(yaw)
  const head=p.pos.clone()
  head.y=max(p.pos.y-.3,p.smoothedY)+(first?1.718:1.448)-p.crouch*.344+.023*step*sin(p.stride*2)-impact
  const width=first?0:mix(.616,.698,p.aim)*(1-p.ride*.86)
  const desired=head.clone().addScaledVector(side,width).addScaledVector(fwd,first?.107:-mix(3.609,1.841,p.aim)-p.ride*2.81)
  desired.y+=first?0:.244+p.ride*.956
  const diff=desired.sub(head)
  const length=diff.length();diff.normalize()
  const target=g.world.trace(head,diff,length,.153,true).dist
  // Clear obstructions immediately, then let the camera move back out smoothly.
  if(!dt||first||p.boom<.15)p.boom=target
  p.boom=min(target,damp(p.boom,target,10.3,dt))
  g.camera.pos.copy(head).addScaledVector(diff,max(.001,p.boom-.055))
  g.camera.pos.y=max(g.camera.pos.y,g.world.land.height(g.camera.pos.x,g.camera.pos.z)+.219, .28)
  g.camera.dir.copy(fwd)
  g.camera.yaw=yaw;g.camera.pitch=pitch
  g.camera.hideBody=first||p.boom<(g.camera.hideBody?1.214:1.019)
  g.camera.roll=(p.riding?p.bank*.14:-.008*step*cos(p.stride))*settings.sway
  g.camera.fov=settings.fov+p.fovKick-p.aim*(p.weapon===2?31:18)+(first?6:0)
  p.eye.copy(p.pos);p.eye.y+=1.475-.252*p.crouch
}
