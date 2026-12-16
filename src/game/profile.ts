import {readEntry,writeEntry} from '../core/platform'
import { clamp,vec,min,max,pad,type V3 } from '../core/math'
import { SITES, RACE, type SiteId } from '../world/atlas'
import type { EnemyKind } from './combat'
import type { PersonId } from '../world/settlements'

export type MissionId='fall'|'wind'|'fire'|'ice'|'end'|'survey'|'race'|'rescue'|'salvage'|'echoes'
export type Upgrade='output'|'coil'|'armor'|'thrust'|'shock'|'drive'
export const UPGRADES: Record<Upgrade,{name:string,desc:string,cost:number,stat:(level:number)=>string}>={
  output:{name:'Arc amplifier',desc:'Increase damage from all three emitter modes.',cost:45,stat:n=>100+14*n+'% output'},
  coil:{name:'Cryo coils',desc:'Expand the emitter’s charge capacity.',cost:30,stat:n=>100+n*24+' charge'},
  armor:{name:'Aegis mesh',desc:'Increase maximum shield strength.',cost:40,stat:n=>75+n*25+' shield'},
  thrust:{name:'Vector jets',desc:'Extend flight time before the pack cools.',cost:35,stat:n=>(3.9+n*1.2).toFixed(1)+' s lift'},
  shock:{name:'Pulse inverter',desc:'Reduce the cooldown of the field pulse.',cost:45,stat:n=>11-n*2+' s cycle'},
  drive:{name:'Wake drive',desc:'Increase the skimmer’s top boost speed.',cost:40,stat:n=>55+8*n+' m/s'},
}
export const EMPTY_LEVELS:Record<Upgrade,number>={output:0,coil:0,armor:0,thrust:0,shock:0,drive:0}
export const cost=(key:Upgrade,level:number)=> UPGRADES[key].cost+(level===0?0:level===1?30:85)
export const EMITTERS=[
  {name:'Pulse',mode:'Rapid',recovery:.132,draw:4,damage:18,color:0x40eaff,pellets:1,range:155},
  {name:'Prism',mode:'Scatter',recovery:.565,draw:16,damage:12,color:0xff9d36,pellets:9,range:74},
  {name:'Lance',mode:'Heavy',recovery:.84,draw:21,damage:105,color:0xbf85ff,pellets:1,range:260},
]
export type RecordStats={ kills:number,damage:number,distance:number,flown:number,crates:number,mined:number,deaths:number,earned:number,shots:number,hits:number }
export type Encounter = {
  id:string,kind:EnemyKind,faction:string,pos:number[],hp:number,phase:number,link:boolean
}
export type ActiveMission={
  siege?:{round:number,wait:number,remaining:number}
  race?:{gate:number,started:boolean,time:number}
  units:Encounter[]
}
export type Save = {
  version:1,savedAt:number,clock:number,playtime:number,pos:number[],yaw:number,
  pitch?:number,first?:boolean,energy?:number,charge?:number,active?:ActiveMission,
  shield:number,hp:number,patches:number,alloy:number,checkpoint:SiteId,
  flags:string[],broken:string[],levels:Record<Upgrade,number>,stats:RecordStats,
  tracked: MissionId, marker?:number[],best:number, weapon:number, riding:boolean, cleared:string[]
}
export type Dialogue={speaker:PersonId|'kite'|'pilot',text:string[],action?:string,detail?:string,accept?:string}
export type Prompt={label:string,id:string,who?:PersonId,key?:string,disabled?:boolean}
export type RadioVoice=Dialogue['speaker']
export type SoundId='hit'|'kill'|'pulse'|'prism'|'lance'|'hostile'|'jump'|'land'|'step'|'boost'|'splash'|'dash'|'hiss'|'ready'|'pulseScan'|'pick'|'hitShield'|'shield'|'explosion'|'alarm'|'boss'|'patch'|'drop'|'chime'|'gate'|'ui'|'back'|'tick'|'thunder'|'vault'|'hum'|'wind'|'call'
export type FxId='impact'|'blast'|'sparks'|'spray'|'dust'|'landing'|'pickup'|'heal'|'pulse'|'smoke'|'chip'|'confetti'
export type Signal=
  |{type:'sound',name:SoundId,pos?:V3,pitch?:number,volume?:number}
  |{type:'fx',name:FxId,pos:V3,color:number,scale:number,dir?:V3}
  |{type:'radio',speaker:RadioVoice,text:string}
  |{type:'toast',text:string,sub?:string,kind?:'loot'|'alert'|'story'|'location'|'info'}
  |{type:'trace',a:V3,b:V3,color:number,strength:number,hostile:boolean}
  |{type:'popup',pos:V3,value:number,crit:boolean}
  |{type:'dialogue',data:Dialogue}
  |{type:'screen',screen:'map'|'gear'|'ending'|'choice'|'death'|'tuning'|'echo'|'fastTravel',arg?:string}
  |{type:'save'}
export const SAVE_KEY='aayux.fallen-orbit.save.1'
export const BACKUP_KEY='aayux.fallen-orbit.previous.1'
export function freshSave():Save {
  return {version:1,savedAt:Date.now(),clock:1,playtime:0,pos:[8,68.12,680],yaw:-.07533,shield:75,hp:100,patches:3,alloy:0,
    checkpoint:'rise',flags:['site-rise'],broken:[],levels:{...EMPTY_LEVELS},stats:{kills:0,damage:0,distance:0,flown:0,crates:0,mined:0,deaths:0,earned:0,shots:0,hits:0},
    tracked:'fall',best:0,weapon:0,riding:false,cleared:[]}
}
// A portable save may come from another browser. Only import fields the game
// understands and reject invalid identifiers, positions or progression data.
const numberIn=(v:unknown,lo=0,hi=1e10):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi
const whole=(x:unknown,limit=1e6)=>numberIn(x,0,limit)&&Number.isInteger(x)
const position=(v:unknown)=>Array.isArray(v)&&v.length===3&&numberIn(v[0],-1060,1060)&&numberIn(v[1],-30,1600)&&numberIn(v[2],-1060,1060)
const token=(v:unknown):v is string=>typeof v==='string'&&/^[a-z0-9-]{1,56}$/.test(v)
const tokens=(v:unknown)=>Array.isArray(v)&&v.length<=12000&&v.every(token)
const optional=(v:unknown)=>v===undefined||typeof v==='boolean'
const validActive=(active:ActiveMission)=>{
  if(!active||typeof active!=='object'||!Array.isArray(active.units)||active.units.length>128)return false
  const {siege,race,units}=active
  if(siege&&(race||typeof siege!=='object'||!whole(siege.round,3)||!numberIn(siege.wait,-.5,8)))return false
  if(race&&(typeof race!=='object'||!whole(race.gate,RACE.length-1)||!numberIn(race.time)||typeof race.started!=='boolean'))return false
  const seen=new Set<string>()
  for(const a of units){
    if(!a||!token(a.id)||!token(a.faction)||seen.has(a.id)||!position(a.pos)||!numberIn(a.hp,.00000001,3000)||
        !['warden','scout','dart','forge','medic'].includes(a.kind)||!whole(a.phase,3)||!a.phase||typeof a.link!=='boolean')return false
    if((a.kind==='warden')!==(a.id==='harrow')||a.kind==='warden'&&a.faction!=='boss'||a.link&&a.faction!=='boss')return false
    seen.add(a.id)
  }
  return true
}
export function parseSave(raw:string|null):Save|undefined{
  if(!raw||raw.length>1024*1024)return
  try{
    const s=JSON.parse(raw)
    if(!s||s.version!==1||!position(s.pos)||!tokens(s.flags)||!tokens(s.broken)||!tokens(s.cleared)||
       !numberIn(s.clock)||!numberIn(s.playtime)||!numberIn(s.savedAt,0,1e15)||!numberIn(s.yaw,-1e6,1e6)||
       !numberIn(s.shield,0,151)||!numberIn(s.hp,0,101)||!whole(s.patches,3)||!whole(s.alloy)||
       !numberIn(s.best)||!whole(s.weapon,2)||typeof s.riding!=='boolean'||
       !SITES.some(site=>site.id===s.checkpoint)||!['fall','wind','fire','ice','end','survey','race','rescue','salvage','echoes'].includes(s.tracked))return
    if(!optional(s.first)||s.pitch!==undefined&&!numberIn(s.pitch,-1.46,1.34)||s.marker!==undefined&&!position(s.marker)||
       s.energy!==undefined&&!numberIn(s.energy,0,100)||s.charge!==undefined&&!numberIn(s.charge,0,172)||
       s.active!==undefined&&!validActive(s.active))return
    const defaults=freshSave()
    if(!s.stats||Object.keys(defaults.stats).some(k=>!numberIn(s.stats[k]))||
       !s.levels||Object.keys(EMPTY_LEVELS).some(k=>!whole(s.levels[k],3)))return
    const known=Object.keys({...defaults,pitch:0,first:false,energy:0,charge:0,active:0,marker:0})
    return Object.fromEntries(known.map(k=>[k,s[k]])) as Save
  }catch{return}
}
export class Storage {
  available=true
  local?:Save
  read(key=SAVE_KEY) {
    try{return parseSave(readEntry(key))??(key===SAVE_KEY?this.local:undefined)}catch{this.available=false;return this.local}
  }
  write(data:Save,key=SAVE_KEY){
    if(key===SAVE_KEY)this.local=data
    try{writeEntry(key,JSON.stringify(data));this.available=true}
    catch{this.available=false}
    return this.available
  }
}
