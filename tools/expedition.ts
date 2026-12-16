/**
 * End-to-end gameplay regression runner. Simulates controller commands against
 * the same fixed timestep simulation as the browser. No teleport, direct damage,
 * grants or edits to the world. Dialogue and puzzle choices use the UI actions.
 */
import assert from 'node:assert/strict'
import {parseSave} from '../src/game/profile'
import { Game } from '../src/game/game'
import { Land } from '../src/world/land'
import { Physics } from '../src/world/physics'
import { populate } from '../src/world/settlements'
import { Ecology } from '../src/world/ecology'
import { defaults } from '../src/render/settings'
import { neutral, type Command } from '../src/core/input'
import { bearing, wrap, dist, vec, type V3, clamp, type Point, forward } from '../src/core/math'
import { solutions } from '../src/game/story'
import type { Signal } from '../src/game/profile'
import type { Enemy } from '../src/game/combat'
const world=new Physics(new Land())
populate(world)
new Ecology(world)
const g=new Game(world,{...defaults})
const {p}=g
const hr=(pos:V3)=>pos.toArray().map(n=>n.toFixed(1)).join(',')
const tell=(msg:string)=>console.log(g.playtime.toFixed(1),hr(p.pos),Math.round(p.hp)+'+'+Math.round(p.shield),msg)
let retries=0,minHP=100,damage=0,lastSiege=0
const signals:Signal[]=[]
function step(q=neutral()){
 const hp=p.hp+p.shield
 for(let physics=0;physics<2;physics++){
   g.update(q,1/120)
   q.lookX=q.lookY=0
   q.pressed.clear()
   q.slot=-1
   for(const s of g.events){
     if(s.type==='dialogue'||s.type==='screen')signals.push(s)
     if(s.type==='toast'&&['alert','story'].includes(s.kind||'')&&process.env.VERBOSE)tell(s.text)
   }
   g.events.length=0
   if(g.story.siege)lastSiege=g.story.siege.round
   if(g.dead)throw Error('Pilot down at '+hr(p.pos))
 }
 damage+=Math.max(0,hp-p.hp-p.shield)
 minHP=Math.min(minHP,p.hp)
}
const wait=(t:number)=>{for(let i=0;i<t*60;i++)step()}
const press=(code:string)=>{const q=neutral();q.pressed.add(code);step(q)}
function face(q:Command,point:Point,up?:number) {
 const k=1-p.aim*.52
 q.lookX=clamp(wrap(bearing(p.pos,point)-p.yaw),-.115,.115)/k
 q.lookY=clamp(p.pitch-(up??-.103),-.087,.087)/k
}
function goto(point:Point,radius:number,fly=false,elapsed=60) {
 if(p.riding!==fly)press('KeyV')
 assert.equal(p.riding,fly,'failed to switch vehicle')
 let previous=dist(p.pos,point),lift=0,stalled=0
 for(let i=0;i<elapsed*60;i++){
    const q=neutral()
    face(q,point)
    const d=dist(p.pos,point)
    const straight=Math.cos(wrap(bearing(p.pos,point)-p.yaw))>.8
    const braking=fly&&d<radius+p.speed*.115
    q.crouch=braking||!straight&&fly
    if(d<=radius&&(!fly||p.speed<5)){
      if(!fly&&Math.abs(p.pos.y-world.land.height(p.pos.x,p.pos.z))>3.1){step();continue}
      return
    }
    if(!braking&&straight&&d>radius){
      q.z=fly?clamp((d-radius+.25)*.26,.13,1):1
      q.sprint=d>(fly?24:4)&&p.energy>29
    }
    if(straight&&previous-d<.013&&!braking&&d>radius)stalled++
    else stalled=0
    if(stalled>19&&lift<=0&&p.energy>15){
      q.pressed.add('Space');lift=fly?61:39
      retries++
    }
    if(lift>0){q.space=true;lift--}
    previous=d
    step(q)
 }
 throw Error('Navigation to '+JSON.stringify([point.x,point.z])+' stopped at '+hr(p.pos)+' '+world.near(p.pos.x,p.pos.z).filter(o=>!o.dead&&dist(p.pos,o.pos)<6).map(o=>o.kind+' '+hr(o.pos)))
}
function approach(id:string){
  const pt=world.byId.get(id)?.pos??g.story.crew.find(c=>c.id===id)?.pose.pos
  assert.ok(pt)
  if(p.riding&&dist(p.pos,pt)>25)goto(pt,18,true)
  goto(pt,2.62)
  for(let i=0;i<30;i++){
    const q=neutral();face(q,pt);step(q)
    if(g.story.prompt?.id===id&&p.speed<3&&Math.abs(wrap(p.yaw-bearing(p.pos,pt)))<.28)return
  }
  assert.equal(g.story.prompt?.id,id,'wanted '+id+' at '+hr(pt)+' got '+g.story.prompt?.id+' at '+hr(p.pos))
}
function use(id:string) {
  approach(id)
  tell('interact '+id)
  signals.length=0
  press('KeyE')
  for(const evt of signals){
    if(evt.type==='dialogue'&&evt.data.action)g.story.act(evt.data.action)
    if(evt.type==='screen'&&evt.screen==='tuning'){
      assert.equal(evt.arg,id)
      assert.ok(g.story.tuned(id,solutions[Number(id.slice(-1))]))
    }
  }
}
function aim(q:Command,target:V3){
 const at=g.camera.pos
 const yaw=bearing(at,target),pitch=Math.atan2(target.y-at.y,dist(at,target))
 const k=1-p.aim*.52
 q.lookX=clamp(wrap(yaw-p.yaw),-.086,.086)/k
 q.lookY=clamp(p.pitch-pitch,-.071,.071)/k
}
function visible(e:Enemy){return world.clear(g.camera.pos,e.pos,.043)&&world.clear(p.eye,e.pos,.043)}
function fight(factions:string[],limit=85){
 if(p.riding)press('KeyV')
 let hold:Enemy|undefined,blocked=0
 for(let i=0;i<limit*60;i++){
   const q=neutral()
   const alive=g.combat.enemies.filter(e=>e.alive&&!e.anchored&&(factions.includes(e.faction)||e.isAlert&&dist(p.pos,e.pos)<45))
   if(!alive.length&&!(factions.includes('siege')&&g.story.siege)){
     wait(.38)
     tell('clear '+factions+' • '+g.stats.kills)
     return
   }
   if(p.hp<63&&p.patches>0)q.pressed.add('KeyH')
   if(!alive.length){step(q);continue}
   const sorted=alive.sort((a,b)=>priority(a)-priority(b))
   function priority(e:Enemy){return dist(p.pos,e.pos)+(!visible(e)?120:0)+(e.kind==='medic'?-12:0)+(hold===e?-21:0)}
   const e=hold=sorted[0]
   const range=dist(p.pos,e.pos)
   const clear=visible(e)
   aim(q,e.pos)
   if(range<24&&p.pulseCD===0)q.pressed.add('KeyQ')
   if(g.has('iona'))q.slot=e.kind==='warden'||e.kind==='forge'||range>43?2:0
   q.fire=g.combat.target.enemy!==undefined
   if(!clear||range>63){
     blocked++
     if(Math.abs(q.lookX)<.03){q.z=1;q.sprint=true}
     if(blocked>33&&blocked%145<92){q.space=true;if(p.onGround)q.pressed.add('Space')}
   }else{
     blocked=0
     q.x=range>9?Math.sign(Math.sin(g.playtime*1.69)):0
     if(g.combat.novas.length&&p.energy>26){q.space=true;if(p.onGround)q.pressed.add('Space')}
   }
   step(q)
 }
 throw Error('Fight timeout at '+hr(p.pos)+' versus '+factions.flatMap(f=>g.combat.living(f)).map(e=>e.id+' '+hr(e.pos)+'/'+e.hp.toFixed(0)))
}
function destroy(id:string){
 const o=world.byId.get(id)!
 if(o.dead)return
 const pt=o.pos.clone().add(vec(0,o.height*.61,0))
 for(let i=0;i<560&&!o.dead;i++){
    const q=neutral();aim(q,pt);q.slot=2
    q.fire=g.combat.target.prop===o
    if(i>64&&!q.fire){
      if(p.onGround)q.pressed.add('Space')
      q.space=true;q.z=dist(p.pos,pt)>15?1:0
    }
    step(q)
 }
 assert.ok(o.dead,'unable to reach '+id+' from '+hr(p.pos))
}
function race(){
 use('race')
 assert.ok(g.story.race)
 for(let i=0;i<7500&&g.story.race;i++){
   const q=neutral()
   const gate=g.story.gates[g.story.race.gate]
   const theta=wrap(bearing(p.pos,gate)-p.yaw)
   q.z=1;q.sprint=Math.abs(theta)<.64&&dist(p.pos,gate)>38
   face(q,gate)
   if(Math.abs(theta)>.92)q.crouch=true
   step(q)
 }
 assert.ok(g.has('gold'),'race finished at '+g.best+' last gate '+g.story.race?.gate+' '+hr(p.pos))
 tell('Slipstream '+g.best.toFixed(2))
}
function expedition(){
 const start=Date.now()
 for(let i=0;i<430&&g.story.prompt?.id!=='distress';i++){const q=neutral();q.z=1;q.sprint=true;step(q)}
 assert.equal(g.story.prompt?.id,'distress')
 press('KeyE')
 fight(['tutorial'])
 assert.ok(g.has('secure'))
 for(const [x,z] of [[10,602],[-5,572],[4,548],[21,531],[30,513]])goto({x,z},2.5)
 use('iona')
 assert.ok(g.has('iona'))
 assert.ok(g.upgrade('output'))
 for(const [x,z] of [[30,454],[108,395],[280,476]])goto({x,z},12,true)
 race()
 goto({x:-498,z:223},18,true)
 for(const [i,faction] of [[2,'sail'],[1,'west'],[0,'north']] as const){
   goto(world.byId.get('wind-'+i)!.pos,24,true)
   fight([faction])
   use('wind-'+i)
 }
 use('choir')
 assert.ok(g.has('wind'))
 assert.ok(g.upgrade('armor'))
 goto({x:-348,z:182},14,true)
 goto({x:448,z:171},16,true)
 goto({x:554,z:135},10,true)
 fight(['kiln','slag'])
 for(let i=0;i<3;i++)destroy('core-'+i)
 use('kiln')
 assert.ok(g.has('kiln'))
 assert.ok(g.upgrade('output'))
 for(const [x,z] of [[467,170],[347,-256],[403,-356],[395,-458]])goto({x,z},18,true)
 fight(['ice'])
 use('lens')
 fight(['siege'])
 assert.equal(lastSiege,3)
 assert.equal(g.story.count,3)
 assert.ok(g.upgrade('coil'))
 assert.ok(g.upgrade('armor'))
 for(const [x,z] of [[393,-338],[0,-361],[-108,-640],[-112,-742]])goto({x,z},11,true)
 assert.ok(g.combat.boss)
 fight(['point','boss'])
 assert.ok(g.has('harrow'))
 use('crown')
 assert.ok(signals.some(e=>e.type==='screen'&&e.screen==='choice'))
 const checkpoint=parseSave(JSON.stringify(g.save()))
 assert.ok(checkpoint)
 g.story.end('lift')
 assert.ok(g.story.missions().filter(m=>!m.side).every(m=>m.done))
 assert.ok(g.has('lift')&&!g.has('silence'))
 const second=new Game(world,{...defaults},checkpoint)
 second.story.end('silence')
 assert.ok(second.has('silence')&&!second.has('lift'))
 assert.ok(second.story.missions().filter(m=>!m.side).every(m=>m.done))
 tell('Complete')
 console.log({stats:g.stats,retries,minHP,damage,runMS:Date.now()-start})
}
expedition()
