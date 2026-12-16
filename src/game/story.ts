import { PI,damp,vec,d2,dist,sq,max,min,abs,clamp,timeText,forward,random,turn,bearing,sin,cos,type V3 } from '../core/math'
import { RACE,SITES,TOWERS,site, type SiteId } from '../world/atlas'
import { BLACK_BOXES,CORES,LOGS,ROSTER,SURVEYS,WAYSTATIONS,type PersonId } from '../world/settlements'
import type { Game } from './game'
import { idlePose,type Pose } from '../actors/pose'
import type { MissionId,Dialogue,Prompt } from './profile'
import type { Prop } from '../world/physics'

export type Marker={id:string,name:string,pos:V3,kind:'main'|'side'|'danger'|'custom'|'travel'|'loot'|'story'|'scan'|'race'|'friend',site?:SiteId}
export type Mission={id:MissionId,title:string,detail:string,goal:string,markers:Marker[],done:boolean,side:boolean,available:boolean,progress:string}
export type Person={id:PersonId,pose:Pose,home:V3,name:string,role:string,style:number,stage:number,wait:number,seed:number}
type RaceRun={time:number,gate:number,started:boolean}
type Siege={round:number,wait:number,remaining:number}
export const solutions=[[2,4,1],[4,2,5],[3,5,2]]
const counts=(done:number,total:number)=>done+' / '+total

export class Story{
  crew:Person[]=[]
  gates:V3[]=[]
  race?:RaceRun
  siege?:Siege
  prompt?:Prompt
  nearby:Prop[]=[]
  location=''
  regionCD=0
  scanDelay=0
  firstHint=0
  constructor(public g:Game){
    const land=g.world.land
    ROSTER.forEach((o,i)=>{
      const home=land.at(o.x,o.z)
      const pose=idlePose(home.clone())
      pose.yaw=pose.facing=Math.PI+.63*sin(i*31)
      this.crew.push({id:o.id,name:o.name,style:o.style,role:o.role,pose,home,wait:i+1,stage:0,seed:i*12.187})
    })
    this.gates=RACE.map(([x,z])=>land.at(x,z,2.7))
  }
  actor(id:PersonId){return this.crew.find(n=>n.id===id)!}
  get count(){
    return Number(this.g.has('wind'))+Number(this.g.has('kiln'))+Number(this.g.has('lens'))
  }
  marker(id:string,name:string,kind:Marker['kind']='main'):Marker{
    const p=this.g.world.byId.get(id)
    if(p)return {id,name,kind,pos:p.pos.clone().add(vec(0,min(p.height+1,6),0))}
    const ally=this.crew.find(n=>n.id===id)
    if(ally)return {id,name,kind,pos:ally.pose.pos.clone().add(vec(0,2.62,0))}
    const foe=this.g.combat.enemies.find(e=>e.id===id)
    if(foe)return {id,name,kind,pos:foe.pos.clone().add(vec(0,foe.radius+.73,0))}
    return {id,name,kind,pos:vec()}
  }
  missions():Mission[]{
    const g=this.g,has=g.has
    const all:Mission[]=[]
    const add=(id:MissionId,title:string,detail:string,goal:string,markers:Marker[],done:boolean,available:boolean,progress='',side=false)=>{
      all.push({id,title,detail,goal,markers:done?[]:markers,done,available,progress,side})
    }
    const pod=has('distress'),haven=has('iona'),s=has('secure')
    const tutorial=g.combat.living('tutorial')
    add('fall','Afterfall','Your landing capsule split away from the Ardent. Follow the emergency ping to find the rest of the crew.',
      !pod?'Reach the distress beacon':!s?'Disable the seekers':'Find Iona in Haven',
      !pod?[this.marker('distress','Distress beacon')]:!s?tutorial.map(e=>this.marker(e.id,'Seeker','danger')):[this.marker('iona','Iona Vale')],
      haven,true,!pod?'':!s?counts(2-tutorial.length,2):'')
    const fans=TOWERS.map((_,i)=>'wind-'+i).filter(k=>!has(k))
    add('wind','The Wind Choir','Three collectors are broadcasting out of phase. Tune each one to its reference note, then send the pattern through the west array.',
      fans.length?'Retune the collectors':'Link the west array',fans.length?fans.map(k=>this.marker(k,'Collector '+(Number(k.at(-1))+1))):[this.marker('choir','West array')],
      has('wind'),haven,counts(3-fans.length,3))
    const cores=CORES.map((_,i)=>'core-'+i).filter(k=>!has(k))
    add('fire','Heart of Cinder','An extraction plant is draining the Meridian. Shatter the glowing red condensers and reroute the remaining power at the console.',
      cores.length?'Destroy the condensers':'Reroute the power',cores.length?cores.map(k=>this.marker(k,'Condenser','danger')):[this.marker('kiln','Plant console')],
      has('kiln'),haven,counts(3-cores.length,3))
    const invaders=g.combat.living('siege')
    add('ice','The Last Observatory','Frostline can still see the Ardent’s orbit. Start a deep scan at the dish and stay in range until the last defense wave falls.',
      this.siege?(invaders.length?'Defend the observatory':'Hold the site'):'Start the deep scan',
      this.siege&&invaders.length?invaders.map(e=>this.marker(e.id,e.stats.name,'danger')):[this.marker('lens','Frostline dish')],
      has('lens'),haven,this.siege?'Wave '+this.siege.round+' / 3':'')
    const ended=has('lift')||has('silence')
    add('end','Fallen Orbit','Climb to the foot of the broken ring. Bring down its guardian and decide how to use the last of the Meridian’s power.',
      !has('harrow')?g.combat.boss?.anchored?'Disable the linked drones':g.combat.boss?'Defeat the Harrow':'Reach the Crown':'Choose the Meridian’s fate',
      g.combat.boss?.anchored?g.combat.anchors.map(a=>this.marker(a.id,'Shield link','danger')):[g.combat.boss?this.marker('harrow','The Harrow','danger'):this.marker('crown','The Meridian')],ended,haven&&this.count===3,this.count<3?counts(this.count,3):'')
    const beacons=SURVEYS.map((_,i)=>'survey-'+i).filter(k=>!has(k))
    add('survey','What the Tide Kept','Nila is tracing a migration through three living crystals. Use your pulse within 25 metres of each violet bloom and bring her the recordings.',
      !has('nila')?'Talk to Nila':beacons.length?'Pulse near the blooms':'Return to Nila',
      has('nila')&&beacons.length?beacons.map(k=>this.marker(k,'Tide bloom','side')):[this.marker('nila','Nila Sen','side')],has('survey'),haven,counts(3-beacons.length,3),true)
    const gate=this.race?.gate??0
    add('race','Slipstream','Jett marked a courier run around the cove. Pass through every sky gate in sequence on your skimmer. Break 60 seconds for a bonus.',
      this.race?'Fly through the gates':'Start the courier run',this.race?[{id:'gate',name:'Gate '+(gate+1),pos:this.gates[gate],kind:'race'}]:
        [this.marker('race','Race start','side')],has('race')&&!this.race,haven,this.race?counts(gate,this.gates.length):g.best?g.best.toFixed(2)+' s':'',true)
    add('rescue','A Light in the Grove','A medical courier is down in Vesper Grove. Clear the nearby sentries, recover its core and take it back to Haven.',
      !has('lin')?'Talk to Lin':!has('medevac')?'Recover the courier':'Return to Lin',!has('lin')||has('medevac')?[this.marker('lin','Lin Tan','side')]:
        [this.marker('medevac','Medical courier','side')],has('rescue'),haven,'',true)
    add('salvage','Names in the Dark','Reed is counting the survivors aboard the Ardent. A sealed manifest rests in the field case behind the wreck.',
      !has('reed')?'Find the salvager':!has('manifest')?'Find the manifest':'Give Reed the manifest',
      [has('reed')&&!has('manifest')?this.marker('manifest','Field case','side'):this.marker('reed','Reed Moss','side')],has('salvage'),haven,'',true)
    const echoes=BLACK_BOXES.map((_,i)=>'echo-'+i).filter(k=>!has(k))
    add('echoes','The Black Boxes','Nine flight recordings survived the fall. Follow their signals across the archipelago. Collected recordings can be read in the journal.',
      'Recover the recordings',echoes.map(k=>this.marker(k,'Flight recorder','story')),!echoes.length,true,counts(9-echoes.length,9),true)
    return all
  }
  active(){
    const missions=this.missions()
    const id=this.race?'race':this.siege?'ice':this.g.combat.boss?'end':this.g.tracked
    return missions.find(m=>m.id===id&&!m.done&&m.available)??missions.find(m=>m.available&&!m.done)
  }
  markers(){
    const a=this.active()
    const list=a?.markers.slice()??[]
    const target=this.g.marker
    if(target)list.push({id:'custom',name:'Waypoint',kind:'custom',pos:target.clone()})
    return list
  }
  tryScan(){
    const g=this.g
    let found=false
    for(let i=0;i<SURVEYS.length;i++){
      const key='survey-'+i
      const pos=g.world.byId.get(key)!.pos
      if(!g.has(key)&&pos.distanceTo(g.p.pos)<25){
        g.complete(key);g.reward(14,'Bloom sampled')
        g.radio('nila',['There’s a second heartbeat inside that one. Can you hear it?','A whole family, singing in the dark. I thought we’d lost them.','Those are migration calls. The gliders carry the notes between islands.'][i])
        found=true
      }
    }
    if(!found){
      const n=g.world.props.filter(p=>!p.dead&&['shard','crate','echo','cache'].includes(p.kind)&&dist(p.pos,g.p.pos)<92).length
      if(n)g.toast(n+' signal'+(n===1?'':'s')+' nearby','Salvage and recordings highlighted','info')
    }
  }
  converse(who:PersonId){
    const g=this.g,has=g.has
    const talk=(text:string[],action?:string,accept?:string)=>g.events.push({type:'dialogue',data:{speaker:who,text,action,accept}})
    if(who==='iona'){
      if(!has('secure'))return talk(['I heard another pod on the ridge. Check the distress beacon before we lose its signal.'])
      if(!has('iona'))return talk([
        'You walked out of that crater? Good. We’re short one pilot and twelve thousand people are still asleep in the Ardent’s orbital cradle.',
        'When the Meridian broke, its harvesters turned on us. The ship is losing altitude. We need power from the west array, Cinder Works and Frostline.',
        'Take my skimmer. I’ve paired it with your suit and unlocked two more emitter modes. Start wherever you like. Just bring our people home.'
      ],'iona','Take the skimmer')
      if(has('end'))return talk([has('lift')?'A sunrise with everyone accounted for. I could get used to this.':'The gliders are back. I heard them in the bay this morning.'])
      return talk(['The sky bridge takes three signals. You have '+this.count+' of them. I can rebuild your equipment with anything you salvage.'],'gear','Open workshop')
    }
    if(who==='arun')return talk([has('wind')?'Perfect pitch. I heard it all the way down here.':'Three voices, one note. Match the amber trace to the blue one on each wind collector. Try listening with your eyes.'],'track-wind','Track the array')
    if(who==='jett')return talk(['The blue gates go all the way around the bay. Keep the drive hot on the straights. I’ll buy you a drink if you beat a minute.'],'race','Start race')
    if(who==='lin'){
      if(has('rescue'))return talk(['The courier made it through. I have more patches if you need them.'],'heal','Restock')
      if(has('medevac'))return talk(['You got the cold cell back. Those vials will last three more winters now. Thank you.'],'rescue','Deliver the cell')
      return talk(['My courier stopped moving in Vesper Grove. Find the white drone before the sentries tear it apart. I’ll pay you in alloy.'],'lin','Track the courier')
    }
    if(who==='reed'){
      if(has('salvage'))return talk(['I’m going to read every name tonight. I’ll make sure somebody remembers.'])
      if(has('manifest'))return talk(['I know this handwriting. My brother filed this log. I thought I’d never see it again.'],'salvage','Give the manifest')
      return talk(['Our passenger manifest went down with the ferry. Check the case behind the aft engines. I need to know their names.'],'reed','Find the case')
    }
    if(has('survey'))return talk(['Three islands, one song. I can track the young ones all the way home from here.'])
    if(SURVEYS.every((_,i)=>has('survey-'+i)))return talk(['There. The three calls overlap. They’re using the islands as a compass. You found the nursery.'],'survey','Share the data')
    talk(['The sky gliders sing to the purple blooms. I need all three calls to map their route. Stand close, then fire your field pulse.'],'nila','Track the blooms')
  }
  act(id:string){
    const g=this.g
    if(['iona','rescue','survey','salvage'].includes(id)&&g.has(id))return
    if(id==='iona'&&!g.has('secure'))return
    if(['nila','lin','reed'].includes(id)&&!g.has('iona')){
      g.toast('Meet Iona first','Finish Afterfall to take assignments','info');return
    }
    switch(id){
      case 'iona':
        g.complete('iona');gReward(g,55);g.tracked='wind';g.checkpoint='haven'
        g.p.shield=g.maxShield;g.p.hp=100;g.p.patches=3
        g.toast('Skimmer linked','V  Summon skimmer     •     1 / 2 / 3  Emitter modes','story')
        g.radio('kite','All three stations are marked on the map. You choose the route, pilot.')
        break
      case 'gear':g.events.push({type:'screen',screen:'gear'});break
      case 'heal':g.rest();break
      case 'track-wind':g.tracked='wind';break
      case 'race':this.startRace();break
      case 'nila':case 'reed':case 'lin':
        g.complete(id);g.tracked=id==='nila'?'survey':id==='reed'?'salvage':'rescue'
        g.toast('New assignment',this.active()?.title,'story')
        break
      case 'rescue':case 'survey':case 'salvage':
        g.complete(id);gReward(g,90);g.toast('Assignment complete','90 alloy received','story');g.rest()
        break
    }
  }
  offer(p:Prop):Prompt|undefined{
    const g=this.g,id=p.id
    if(p.dead)return
    if(p.kind==='tether')return {id,label:'Travel network'}
    if(p.kind==='cache')return {id,label:id==='manifest'?'Recover manifest':'Open field case'}
    if(p.kind==='echo')return {id,label:'Recover recording'}
    if(p.kind==='conduit'&&!g.has(id))return {id,label:'Sample tide bloom',key:'Q'}
    if(p.kind==='crate'||p.kind==='shard')return {id,label:p.kind==='crate'?'Salvage crate':'Harvest prism'}
    if(id==='medevac'&&!g.has(id))return {id,label:'Recover courier'}
    if(p.kind!=='terminal')return
    if(id==='distress'&&!g.has(id))return {id,label:'Answer distress beacon'}
    if(id==='workshop')return {id,label:'Suit workshop'}
    if(id==='race')return {id,label:'Start Slipstream'}
    if(id.startsWith('wind-')&&!g.has(id))return {id,label:'Tune collector'}
    if(id==='choir'&&!g.has('wind'))return {id,label:'Connect west array'}
    if(id==='lens'&&!g.has('lens')&&!this.siege)return {id,label:'Start deep scan'}
    if(id==='kiln'&&!g.has('kiln'))return {id,label:'Reroute power'}
    if(id==='crown'&&!g.has('end'))return {id,label:'Access Meridian'}
  }
  findPrompt(){
    const g=this.g,player=g.p
    if(this.race)return {id:'abort',label:'Leave race'}
    let best=Infinity,option:Prompt|undefined
    const nearby=()=>this.nearby=g.world.near(player.pos.x,player.pos.z)
    const score=(p:V3,radius:number)=>{
      const range=dist(p,player.pos)
      if(range>radius||abs(p.y-player.pos.y)>3.57)return Infinity
      const angle=Math.cos(bearing(player.pos,p)-player.yaw)
      return range-.5*angle
    }
    for(const n of this.crew){
      const d=score(n.pose.pos,4.91)
      if(d<best){best=d;option={id:n.id,who:n.id,label:'Talk to '+n.name}}
    }
    for(const p of nearby()){
      const d=score(p.pos,p.kind==='terminal'?4.24:3.647)
      if(d>=best)continue
      const o=this.offer(p)
      if(o){best=d;option=o}
    }
    return option
  }
  link(id:string){
    const g=this.g
    g.complete(id);gReward(g,80)
    const total=this.count
    const title=this.missions().find(m=>m.id===(id==='kiln'?'fire':id==='lens'?'ice':'wind'))!.title
    g.toast(title+' complete','Station '+total+' of 3 online','story')
    g.effect('pulse',g.p.pos,0x7ffaff,2)
    g.sound('vault')
    if(total===3){
      g.tracked='end'
      g.radio('iona','All stations are green. Find the Crown at the foot of the Meridian. There’s just enough power for one transmission.')
    }else{
      g.tracked=!g.has('wind')?'wind':!g.has('kiln')?'fire':'ice'
      g.radio('kite',total===1?'A clean signal. Two more connections and we can reach the Ardent.':'One station left. The cradle is falling faster than I expected.')
    }
    g.p.hp=100;g.p.shield=g.maxShield
  }
  interact(){
    const g=this.g,p=g.p,offer=this.findPrompt()
    if(!offer)return
    const id=offer.id
    if(id==='abort'){this.stopRace();return}
    if(p.riding)g.mount()
    if(offer.who)return this.converse(offer.who)
    const prop=g.world.byId.get(id)
    if(!prop)return
    g.sound('ui')
    if(prop.kind==='crate'||prop.kind==='shard'){g.combat.damageProp(prop,200);return}
    if(prop.kind==='cache'||prop.kind==='echo'){
      prop.dead=true;g.broken.add(id);g.complete(id)
      g.effect('pickup',prop.pos,0x59ebf7,1);g.sound('pick')
      if(prop.kind==='echo'){
        g.reward(15,'Recorder secured')
        g.events.push({type:'screen',screen:'echo',arg:id})
      }else{
        g.reward(id==='manifest'?25:31,id==='manifest'?'Manifest recovered':'Field case opened')
        p.patches=min(3,p.patches+1)
      }
      return
    }
    if(prop.kind==='conduit'){g.combat.pulse();return}
    if(prop.kind==='tether'){
      g.rest()
      g.events.push({type:'screen',screen:'fastTravel',arg:id.slice(7)})
      return
    }
    if(id==='distress'){
      g.complete('distress')
      g.radio('iona','You’ve got company, pilot. Take out the seekers, then follow the road to Haven.')
      g.combat.firstWave()
      g.toast('Seekers inbound','Aim and fire   •   Q releases a stunning pulse','alert')
      return
    }
    if(id==='workshop'){this.act('gear');return}
    if(!g.has('iona')){g.toast('Network offline','Find the engineer in Haven first','alert');return}
    if(id.startsWith('wind-')){
      g.events.push({type:'screen',screen:'tuning',arg:id});return
    }
    if(id==='choir'){
      if(TOWERS.some((_,i)=>!g.has('wind-'+i))){g.tracked='wind';g.toast('Out of phase','Tune all three wind collectors first','alert')}
      else this.link('wind')
    }else if(id==='kiln'){
      if(CORES.some((_,i)=>!g.has('core-'+i))){g.tracked='fire';g.toast('Power diverted','Destroy the three red condensers','alert')}
      else this.link('kiln')
    }else if(id==='lens'){
      g.tracked='ice';this.siege={round:0,wait:1.7,remaining:0}
      g.toast('Deep scan started','Stay within 90 m of the dish','story')
      g.radio('kite','Picking up three groups. Stay close to the dish. I’ll keep the signal open.')
    }else if(id==='medevac'){
      if(g.combat.living('grove').length){g.toast('Courier locked','Clear the sentries in Vesper Grove','alert');return}
      g.complete('medevac');g.tracked='rescue';g.complete('lin')
      g.toast('Cold cell recovered','Return to Lin in Haven','story')
    }else if(id==='race'){this.startRace()}
    else if(id==='crown'){
      if(this.count<3)g.toast('Meridian offline','Connect all three stations first','alert')
      else if(!g.has('harrow'))g.toast('Meridian locked','Disable the Harrow','alert')
      else g.events.push({type:'screen',screen:'choice'})
    }
  }
  tuned(id:string,values:number[]){
    const correct=solutions[Number(id.at(-1))]
    if(!id.startsWith('wind-')||this.g.has(id)||!correct||!correct.every((v,i)=>v===values[i]))return false
    const g=this.g
    g.complete(id);gReward(g,15);g.tracked='wind'
    g.toast('Frequency locked','Collector '+(Number(id.at(-1))+1)+' online','story')
    g.sound('vault');return true
  }
  end(choice:'lift'|'silence'){
    const g=this.g
    if(g.has('end')||!g.has('harrow'))return
    g.complete('end');g.complete(choice)
    g.sound('vault')
    g.events.push({type:'screen',screen:'ending',arg:choice})
    g.tracked='survey'
  }
  startRace(){
    const g=this.g
    if(!g.has('iona')){g.toast('A skimmer is required','Talk to Iona in Haven','info');return}
    this.race={time:0,gate:0,started:false}
    const p=g.p
    p.pos.copy(g.world.land.at(285,585.5,1.29));p.yaw=p.facing=0;p.pitch=-.094;p.velocity.set(0,0,0)
    p.smoothedY=p.pos.y;p.bank=0;p.coast=0;p.hit=0;p.jetLock=false
    p.riding=true;p.energy=100;p.ride=1;p.shield=g.maxShield
    g.sound('gate');g.toast('Slipstream','Timer starts at the first gate','story')
  }
  stopRace(){
    this.race=undefined;this.g.toast('Run cancelled','Visit Slipstream to try again','info')
  }
  stepRace(dt:number){
    const g=this.g,r=this.race!
    if(!g.p.riding){this.stopRace();return}
    if(r.started)r.time+=dt
    const gate=this.gates[r.gate]
    if(dist(gate,g.p.pos)<14.1&&abs(g.p.pos.y-gate.y)<16){
      g.sound('gate',undefined,1+r.gate*.057)
      g.effect('confetti',g.p.pos,0x4ae6ff,1.236)
      r.gate++;r.started=true;g.p.energy=min(100,g.p.energy+19)
      if(r.gate>=this.gates.length){
        const best=!g.best||r.time<g.best
        if(best)g.best=r.time
        if(!g.has('race'))gReward(g,60)
        if(!g.has('gold')&&r.time<60){gReward(g,60);g.complete('gold')}
        g.complete('race')
        this.race=undefined;g.sound('vault')
        g.toast(best?'Personal best':'Run finished',r.time.toFixed(2)+' s   •   Best '+g.best.toFixed(2)+' s','story')
      }
    }
  }
  stepSiege(dt:number){
    const g=this.g,s=this.siege!,center=site('lens')
    if(dist(g.p.pos,center)>90){
      this.siege=undefined;g.combat.purge('siege')
      g.toast('Signal lost','Return to Frostline to restart the scan','alert')
      return
    }
    const alive=g.combat.living('siege')
    if(alive.length)return
    if(s.round===3){
      this.siege=undefined;this.link('lens');return
    }
    s.wait-=dt
    if(s.wait>0)return
    s.round++;s.wait=3.72
    const types=([['scout','dart','scout'],['medic','scout','dart','dart'],['forge','scout','scout','dart']] as const)[s.round-1]
    types.forEach((type,i)=>{
      const a=i*2.24+s.round*2.3
      const e=g.combat.spawn('siege-'+s.round+'-'+i,type,395+sin(a)*32,-470+cos(a)*32,'siege')
      e.pos.y+=8;e.memory=15;e.target.copy(g.p.eye);e.isAlert=true
      e.cd+=i*.52
    })
    g.toast('Wave '+s.round+' of 3','Defend the observatory','alert')
  }
  stepCrew(dt:number){
    const g=this.g,p=g.p
    for(const n of this.crew){
      const c=n.pose
      if(dist(p.pos,c.pos)>107)continue
      const close=dist(c.pos,p.pos)<5.65
      n.wait-=dt
      if(n.wait<0&&!close){n.stage++;n.wait=5.44+1.17*sin(n.seed+n.stage)}
      const goal=n.home.clone()
      if(n.stage%3!==0){
        goal.x+=sin(n.seed+n.stage)*2.65
        goal.z+=cos(n.stage*n.seed*.38+n.stage)*2.09
      }
      if(g.combat.danger>0&&dist(c.pos,p.pos)<30){
        goal.copy(n.home)
        c.crouch=damp(c.crouch,1,5,dt)
      }else c.crouch=damp(c.crouch,0,5,dt)
      const travel=dist(goal,c.pos)>.18&&!close
      const heading=close?bearing(c.pos,p.pos):travel?bearing(c.pos,goal):PI+sin(n.seed+g.clock*.41)*.47
      c.yaw=c.facing=turn(c.facing,heading,6,dt)
      const speed=damp(c.velocity.length(),travel?1.58:0,7,dt)
      c.velocity.copy(forward(c.facing)).multiplyScalar(speed)
      c.pos.addScaledVector(c.velocity,dt)
      c.pos.y=g.world.resolve(c.pos,c.velocity,.331,1.7,.32,c.pos.y)
      c.stride+=speed*dt*3.69
      if(close&&dist(p.pos,c.pos)<.689&&abs(p.pos.y-c.pos.y)<1.45){
        const push=vec(p.pos.x-c.pos.x,0,p.pos.z-c.pos.z).normalize()
        p.pos.addScaledVector(push,.69-dist(c.pos,p.pos))
      }
    }
  }
  update(dt:number){
    const g=this.g,p=g.p
    this.stepCrew(dt)
    this.regionCD-=dt
    if(this.regionCD<=0){
      this.regionCD=.35
      let closest=Infinity, here='Pale Meridian'
      for(const s of SITES){
        const d=dist(p.pos,s)
        if(d<s.width*1.81&&d/s.width<closest){here=s.name;closest=d/s.width}
        if(d<max(34,s.pad+14)&&abs(p.pos.y-s.height)<60){
          if(!g.has('site-'+s.id)){
            g.complete('site-'+s.id)
            if(s.id!=='pod'){
              g.toast(s.name,'Location discovered','location')
              g.sound('chime')
            }
          }
          if(s.id!=='crown'||g.has('harrow'))g.checkpoint=s.id
        }
      }
      this.location=here
      if(g.marker&&dist(p.pos,g.marker)<9){g.marker=undefined;g.toast('Waypoint reached')}
    }
    if(g.has('distress')&&!g.has('secure')&&!g.combat.living('tutorial').length){
      g.complete('secure');g.toast('Ridge clear','Follow the trail to Haven','story')
      g.radio('iona','Nice flying. Meet me inside the orange gates at Haven. I’ve got something faster than those boots.')
    }
    if(this.siege)this.stepSiege(dt)
    if(this.race)this.stepRace(dt)
    const nearCrown=dist(p.pos,site('crown'))
    if(this.count===3&&!g.has('harrow')&&nearCrown<86&&!g.combat.boss)g.combat.summonBoss()
    if(nearCrown>171&&g.combat.boss)g.combat.purge('boss')
    this.prompt=this.findPrompt()
    if(g.playtime>1.5&&!g.has('intro')){
      g.flags.add('intro')
      g.radio('kite','Pilot, you made it. I have one distress ping from the ridge below. Follow the amber diamond.')
    }
    if(g.has('iona')&&p.swim&&!g.has('water-tip')){
      g.flags.add('water-tip')
      g.toast('Skimmer available','Press V to board, even in open water','info')
    }
  }
}
function gReward(g:Game,amount:number){g.p.alloy+=amount;g.stats.earned+=amount}
