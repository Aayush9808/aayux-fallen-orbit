import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game/game'
import {Land} from '../src/world/land'
import {Physics} from '../src/world/physics'
import {populate, BLACK_BOXES, WAYSTATIONS} from '../src/world/settlements'
import {Ecology} from '../src/world/ecology'
import {defaults} from '../src/render/settings'
import {neutral} from '../src/core/input'
import {vec,bearing,wrap,dist,sq,forward} from '../src/core/math'
import {solutions} from '../src/game/story'
import {parseSave} from '../src/game/profile'

const land=new Land(),world=new Physics(land);populate(world)
const eco=new Ecology(world)
const game=()=>new Game(world,{...defaults})
const key=(g:Game,...codes:string[])=>g.update({...neutral(),pressed:new Set(codes)},1/60)
const standby=(g:Game,t:number)=>{for(let i=0;i<t*60;i++){key(g);g.events.length=0}}
function at(g:Game,id:string,off=2){
  const prop=world.byId.get(id)
  assert.ok(prop)
  const p=g.p
  p.pos.copy(land.at(prop.pos.x,prop.pos.z+off))
  p.smoothedY=p.pos.y;p.velocity.set(0,0,0);p.onGround=true;p.riding=false;p.yaw=0
}
function interact(g:Game,id:string){
  at(g,id)
  assert.equal(g.story.findPrompt()?.id,id)
  key(g,'KeyE')
}
test('landing route can be walked at full speed',()=>{
 const g=game()
 const q=neutral();q.z=1;q.sprint=true
 const beacon=world.byId.get('distress')!
 for(let i=0;i<600;i++){
   q.lookX=wrap(bearing(g.p.pos,beacon.pos)-g.p.yaw)
   g.update(q,1/60)
   if(g.story.prompt?.id==='distress')break
 }
 assert.equal(g.story.prompt?.id,'distress',g.p.pos.toArray().toString())
 key(g,'KeyE')
 assert.equal(g.combat.living('tutorial').length,2)
 assert.equal(g.story.active()?.goal,'Disable the seekers')
})
test('boost energy, gravity, land contact and falling over water',()=>{
 const g=game(),q=neutral();q.space=true;q.pressed.add('Space')
 for(let i=0;i<138;i++){g.update(q,1/60);q.pressed.clear()}
 assert.ok(g.p.pos.y>84)
 assert.ok(g.p.energy<63)
 standby(g,4)
 assert.ok(g.p.onGround)
 assert.ok(Math.abs(g.p.pos.y-land.height(8,680))<.04)
 g.p.pos.set(1,5,300)
 standby(g,2)
 assert.equal(g.p.swim,true)
 assert.ok(g.p.pos.y> -1.82)
 g.flags.add('iona')
 key(g,'KeyV');standby(g,.76)
 assert.ok(g.p.riding&&g.p.pos.y>.4)
})
test('world contacts block sight, chain destruction releases them',()=>{
 const g=game()
 const a=world.add('cell',1010,1010,0,1,'test-a',0,11)
 const b=world.add('cell',1012,1010,0,1,'test-b',0,11)
 const c=world.add('wall',1013,1010,0,1,'test-c',0,11)
 assert.equal(world.trace(vec(1010,12,1013),vec(0,0,-1),8).prop,a)
 g.combat.damageProp(a,40)
 assert.ok(a.dead&&b.dead&&c.dead)
 assert.ok(world.clear(vec(1010,12,1013),vec(1010,12,1005)))
 const saved=parseSave(JSON.stringify(g.save()))
 assert.ok(saved)
 const resumed=new Game(world,defaults,saved)
 assert.ok(world.byId.get('test-c')!.dead)
 assert.ok(resumed.broken.has('test-a'))
})
test('all three stations, final encounter, decision and postgame',()=>{
 const g=game()
 interact(g,'distress')
 g.combat.living('tutorial').forEach(e=>g.combat.damageEnemy(e,500))
 key(g);assert.ok(g.has('secure'));g.story.act('iona')
 for(let i=0;i<3;i++){
   interact(g,'wind-'+i)
   assert.equal(g.story.tuned('wind-'+i,[0,1,0]),false)
   assert.equal(g.story.tuned('wind-'+i,solutions[i]),true)
 }
 interact(g,'choir');assert.equal(g.story.count,1)
 interact(g,'kiln');assert.equal(g.story.count,1)
 for(let i=0;i<3;i++)g.combat.damageProp(world.byId.get('core-'+i)!,500)
 interact(g,'kiln');assert.equal(g.story.count,2)
 interact(g,'lens');assert.ok(g.story.siege)
 for(let i=0;i<3;i++){
   standby(g,4)
   assert.ok(g.combat.living('siege').length>=3)
   for(const e of g.combat.living('siege'))g.combat.damageEnemy(e,500)
 }
 key(g);assert.equal(g.story.count,3)
 at(g,'crown');key(g);assert.ok(g.combat.boss)
 for(const phase of [2,3]){
   const boss:import('../src/game/combat').Enemy=g.combat.boss!
   g.combat.damageEnemy(boss,2000)
   assert.equal(boss.bossPhase,phase)
   const hp=boss.hp
   g.combat.damageEnemy(boss,500)
   assert.equal(boss.hp,hp)
   assert.equal(g.combat.anchors.length,phase)
   for(const link of g.combat.anchors)g.combat.damageEnemy(link,400)
   assert.equal(boss.anchored,false)
 }
 g.combat.damageEnemy(g.combat.boss!,2000)
 interact(g,'crown')
 assert.ok(g.events.some(e=>e.type==='screen'&&e.screen==='choice'))
 g.story.end('lift');assert.ok(g.has('end'))
 const restored=new Game(world,defaults,parseSave(JSON.stringify(g.save())))
 assert.ok(restored.has('lift'))
 assert.ok(restored.story.missions().filter(m=>!m.side).every(m=>m.done))
})
test('recordings, courier race and optional activities persist',()=>{
 const g=game();g.complete('secure');g.story.act('iona')
 for(const id of ['nila','reed','lin'])g.story.act(id)
 for(let i=0;i<3;i++){at(g,'survey-'+i);g.p.pulseCD=0;key(g,'KeyQ')}
 g.story.act('survey')
 assert.ok(g.has('survey'))
 g.combat.living('grove').forEach(e=>g.combat.damageEnemy(e,500))
 interact(g,'medevac');assert.ok(g.has('medevac'))
 g.story.act('rescue');interact(g,'manifest');g.story.act('salvage')
 for(let i=0;i<BLACK_BOXES.length;i++)interact(g,'echo-'+i)
 g.story.startRace()
 for(const gate of g.story.gates){g.p.pos.copy(gate);g.story.stepRace(2)}
 assert.equal(g.best,26)
 assert.equal(g.story.race,undefined)
 const save=g.save()
 assert.ok(g.story.missions().filter(m=>m.side).every(m=>m.done))
 assert.ok(save.flags.includes('gold'))
})
test('checkpoints, upgrading, healing and respawn',()=>{
 const g=game()
 assert.equal(g.upgrade('armor'),false)
 g.reward(100,'trial')
 assert.ok(g.upgrade('armor'));assert.equal(g.maxShield,100)
 g.p.invulnerable=0;g.hurt(500);assert.ok(g.dead)
 g.respawn();assert.equal(g.dead,false);assert.equal(g.p.hp,100)
 for(const [id] of WAYSTATIONS){g.complete('site-'+id);assert.ok(g.relocate(id))}
})
test('active scan, race and protected boss survive a JSON round trip',()=>{
  const reload=(g:Game)=>{
    const s=parseSave(JSON.stringify(g.save()));assert.ok(s)
    return new Game(world,{...defaults},s)
  }
  let g=game()
  g.complete('secure');g.complete('distress');g.story.act('iona')
  interact(g,'lens')
  standby(g,2.5)
  assert.equal(g.combat.living('siege').length,3)
  g.combat.damageEnemy(g.combat.living('siege')[0],300)
  g=reload(g)
  assert.equal(g.story.siege?.round,1)
  assert.equal(g.combat.living('siege').length,2)
  g.respawn()
  g.story.startRace()
  g.p.pos.copy(g.story.gates[0]);g.story.stepRace(1)
  standby(g,.5)
  g=reload(g)
  assert.equal(g.story.race?.gate,1)
  assert.ok(g.p.riding)
  g.story.stopRace()
  for(const id of ['wind','kiln','lens'])g.complete(id)
  at(g,'crown');key(g)
  g.combat.damageEnemy(g.combat.boss!,800)
  g.combat.damageEnemy(g.combat.anchors[0],300)
  const hp=g.combat.boss!.hp
  g=reload(g)
  assert.ok(g.combat.boss?.anchored)
  assert.equal(g.combat.boss?.bossPhase,2)
  assert.equal(g.combat.boss?.hp,hp)
  assert.equal(g.combat.anchors.length,1)
  g.combat.damageEnemy(g.combat.anchors[0],300)
  assert.equal(g.combat.boss.anchored,false)
})
test('rejects corrupt or incompatible save files without changing the live game',()=>{
  const g=game(),s=g.save()
  for(const patch of [{weapon:23},{pos:[0,42,null]},{checkpoint:'absent'},{cleared:[42]},{active:{units:[{}]}},
    {levels:{...s.levels,armor:1.2}},{hp:null},{best:-4},{flags:['<bad>']},{clock:'0'},{version:7}]){
    assert.equal(parseSave(JSON.stringify({...s,...patch})),undefined)
  }
  assert.equal(parseSave('{'),undefined)
  assert.equal(parseSave(null),undefined)
  assert.equal(g.p.weapon,0)
})
test('skimmer lift clears obstacles and releases back to hover',()=>{
  const g=game()
  g.complete('iona');key(g,'KeyV')
  const start=g.p.pos.y
  for(let i=0;i<77;i++)g.update({...neutral(),space:true},1/60)
  assert.ok(g.p.pos.y>start+9)
  standby(g,3)
  assert.ok(Math.abs(g.p.pos.y-start)<.6)
})
