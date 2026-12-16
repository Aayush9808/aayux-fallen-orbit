import { icon,mark,wordmark,keycap,keys,action,btn,amount } from './icons'
import { SITES } from '../world/atlas'
import { LOGS,ROSTER } from '../world/settlements'
import { UPGRADES,cost,type Upgrade,type Dialogue,type MissionId } from '../game/profile'
import type { Settings } from '../render/settings'
import { pad,timeText,distanceText,dist,TAU,PI,cos,sin,clamp } from '../core/math'
import { Game } from '../game/game'
import { mapMarkup } from './map'
import { names } from './hud'
import { solutions } from '../game/story'
export type Screen='title'|'loading'|'intro'|'play'|'pause'|'map'|'journal'|'gear'|'guide'|'settings'|'credits'|'confirm'|'ending'|'death'|'tuning'|'echo'|'dialogue'|'choice'|'photo'|'error'
export const tabs=['map','journal','gear','guide','settings'] as const
export const tabTitle=['Map','Journal','Suit','Field guide','Settings']
export function framePanel(page:Screen,content:string,g?:Game){
  const head=tabTitle[tabs.findIndex(t=>t===page)]??'Expedition'
  return `<section class="panel ${page}-panel">
    <header><div class="panel-mark">${mark}<span>AAYUX</span></div>
    ${g?`<nav class="tabs">${tabs.map((t,i)=>btn(t,tabTitle[i],page===t?'current':'')).join('')}</nav>
    <div class="panel-balance">${icon('hex')} ${amount(g.p.alloy)}<span>Alloy</span></div>`:'<h3>'+head+'</h3>'}
    ${btn('back',icon('cross'),'icon-btn close','Back')}</header>
    <section class="panel-inner">${content}</section>
    <footer><div class="keyhelp">${keys('Esc',g?'Resume':'Back')}${g?keys('M','Map')+keys('J','Journal')+keys('G','Suit'):''}</div>
    <div class="panel-version">${g?`${icon('clock')} ${timeText(g.playtime)} <i></i> ${g.story.location}`:'AAYUX: Fallen Orbit &nbsp; / &nbsp; 1.0.0'}</div></footer>
    </section>`
}
const guideGroups=[
  ['Traversal',[
    ['W A S D','Move'],['Mouse','Look around'],['Shift','Sprint or boost'],['Space','Jump, hold for jets'],['F','Dash in any direction'],['C','Crouch, slide or descend'],['V','Summon or leave skimmer'],['X','Change perspective']
  ]],
  ['Field systems',[
    ['Left click','Fire arc emitter'],['Right click','Focus aim'],['R','Vent for a fresh charge'],['1 2 3','Switch emitter mode'],['E','Interact or talk'],['Q','Scan and stun machines'],['H','Apply repair patch'],['G','Upgrade your suit']
  ]],
  ['Navigation',[
    ['M','Map and fast travel'],['J','Missions and recordings'],['P','Photo mode'],['Esc','Pause or return'],['Arrows','Look without a mouse'],['K','Fire without a mouse'],['L','Focus without a mouse'],['Tab','Open journal']
  ]]
] as const
export const guide=()=>`<div class="guide-body scroll">
  <div class="eyebrow"><i></i>Quick reference</div>
  <h2>Field guide</h2>
  <p>Follow the amber diamond to your objective. Talk to Iona at Haven to unlock the skimmer, Prism and Lance.</p>
  <div class="guide-grid">${guideGroups.map(([title,list])=>`<div><h3>${title}</h3>${list.map(([k,v])=>`<div class="binding">${v}${keycap(k)}</div>`).join('')}</div>`).join('')}</div>
  <div class="guide-notes"><p><b>In the field</b> Break crates and turquoise prisms to collect alloy. Use it in the Suit tab. Shields regenerate after a few seconds without damage. A station restores health and patches.</p>
  <p><b>Flight</b> Hold Space to rise and steer with movement keys. Release it to descend. Your suit can swim. On a skimmer, C brakes and Space gives lift. Disembark to fire.</p>
  <p><b>Controller</b> Move and look with the sticks. A jumps, B dashes, X interacts and Y switches modes. Triggers aim and fire. LB pulses, RB boards. Use the D-pad for repairs, camera, suit and journal.</p></div></div>`

const levelSlider=(s:Settings,k:keyof Settings,label:string,min=0,max=1,step=.01,units='%')=>{
  const v=s[k] as number
  const value=units==='%'?Math.round(v*100)+units:units==='°'?v+units:v.toFixed(2)+units
  return `<label class="setting"><span>${label}</span><div><input type="range" min="${min}" max="${max}" step="${step}" data-pref="${k}" data-unit="${units}" value="${v}" aria-label="${label}"><output>${value}</output></div></label>`
}
const toggle=(s:Settings,k:keyof Settings,label:string)=>`<label class="setting"><span>${label}</span><input type="checkbox" data-pref="${k}" ${s[k]?'checked':''}><i></i></label>`
const options=(s:Settings,k:keyof Settings,label:string,items:[string,string][])=>`<label class="setting"><span>${label}</span><select aria-label="${label}" data-pref="${k}">${items.map(([v,t])=>'<option value="'+v+'" '+(s[k]===v?'selected':'')+'>'+t+'</option>').join('')}</select></label>`
export function preferences(s:Settings,hasSave=false){
  return `<div class="settings-body scroll"><div class="eyebrow"><i></i>Configuration</div>
  <h2>Settings</h2>
  <div class="prefs">
  <div><h3>Display</h3>
  ${options(s,'quality','Graphics',[['adaptive','Adaptive'],['performance','Performance'],['high','High'],['ultra','Ultra']])}
  ${levelSlider(s,'fov','Field of view',50,85,1,'°')}
  ${levelSlider(s,'sway','Camera motion')}
  ${toggle(s,'flash','Lightning flashes')}
  ${toggle(s,'fps','Show frame rate')}
  <h3>Sound</h3>
  ${levelSlider(s,'master','Master volume')}${levelSlider(s,'score','Music')}${levelSlider(s,'effects','Effects')}${levelSlider(s,'radio','Comms')}
  </div>
  <div><h3>Gameplay</h3>
  ${options(s,'difficulty','Difficulty',[['story','Story'],['standard','Standard'],['veteran','Veteran']])}
  ${levelSlider(s,'sensitivity','Look sensitivity',.2,2.8,.05,'×')}
  ${toggle(s,'invert','Invert vertical look')}
  ${toggle(s,'assist','Aim assist')}
  ${toggle(s,'autoSprint','Sprint by default')}
  ${toggle(s,'guides','Control hints')}
  ${toggle(s,'subtitle','Radio subtitles')}
  <div class="setting-actions">${action('full','Fullscreen','full',false)}${action('defaults','Defaults','back',false)}${hasSave?action('export','Export save','save',false):''}${action('import','Import save','book',false)}</div>
  <p>Changes are applied immediately and saved on this device.</p></div>
  </div></div>`
}
export function journal(g:Game,id:string){
  const all=g.story.missions(),active=g.story.active()
  const current=all.find(m=>m.id===id)??active??all[0]
  const echo=id.startsWith('echo-')?Number(id.slice(5)):-1
  const log=LOGS[echo]
  const count=all.filter(m=>m.done).length
  return `<div class="journal-inner">
  <div class="journal-list scroll">${[false,true].map(side=>`<div class="mono section-kicker">${side?'Assignments':'Expedition'}</div>
    ${all.filter(m=>m.side===side).map(m=>btn('view-'+m.id,`${icon(m.done?'check':!m.available?'lock':m.id==='race'?'race':m.side?'star':'diamond')}<span>${m.available?m.title:'Unknown signal'}</span>${m.id===active?.id?'<i>Tracking</i>':''}`,'mission-row '+(m===current&&echo<0?'chosen ':'')+(m.done?'complete ':m.available?'':'locked'))).join('')}`).join('')}
  <div class="mono section-kicker">Recordings</div>
  ${LOGS.map((m,i)=>g.has('echo-'+i)?btn('view-echo-'+i,icon('wave')+'<span>'+m.title+'</span>','mission-row '+(i===echo?'chosen':'')):'').join('')||'<p class="muted">No recordings recovered.</p>'}
  </div>
  <div class="mission-detail scroll"><div class="eyebrow"><i></i>${log?'Flight recorder':current.side?'Assignment':'Expedition'}</div>
  <h2>${log?log.title:current.available?current.title:'Unknown signal'}</h2>
  <p>${log?log.text:current.available?current.detail:current.id==='end'?'Restore the west array, Cinder Works and Frostline to locate the signal.':'Complete Afterfall to unlock this mission.'}</p>
  ${log?'<div class="mono accent">'+log.author+'</div>':current.available?`<div class="objective-block"><div class="mono">${current.done?'Status':'Objective'}</div>
    <div>${icon(current.done?'check':'diamond')}<b>${current.done?'Completed':current.goal}</b><span>${current.progress}</span></div></div>
    ${!current.done?action('track-'+current.id,current===active?'Resume mission':'Track mission','diamond'):current.id==='race'?action('map','View race location','map',false):''}`:''}
    <div class="journal-stats"><div><strong>${pad(count)} / ${all.length}</strong><span>Missions</span></div><div><strong>${pad(SITES.filter(s=>g.has('site-'+s.id)).length)} / ${SITES.length}</strong><span>Sites</span></div><div><strong>${pad(LOGS.filter((_,i)=>g.has('echo-'+i)).length)} / 09</strong><span>Logs</span></div></div>
  </div></div>`
}
const glyphs:Record<Upgrade,string>={coil:'bolt',output:'emitter',armor:'shield',thrust:'jet',shock:'pulse',drive:'drive'}
export function gear(g:Game){
  return `<div class="workshop scroll"><div class="eyebrow"><i></i>Field workshop</div>
  <h2>Suit systems</h2><p>Recover alloy from crates, prisms and machines. Each system has three upgrade levels.</p>
  <div class="modules">${(Object.keys(UPGRADES) as Upgrade[]).map(key=>{
    const info=UPGRADES[key],n=g.levels[key],price=cost(key,n),can=g.p.alloy>=price,full=n>=3
    return `<article><div class="module-head">${icon(glyphs[key])}<div><h3>${info.name}</h3><div class="slots">${[1,2,3].map(i=>'<i class="'+(i<=n?'is-on':'')+'"></i>').join('')}</div></div></div>
    <p>${info.desc}</p><div class="new-stat">${info.stat(n)}${full?'':icon('arrow')+'<span>'+info.stat(n+1)+'</span>'}</div>
    <button type="button" class="buy ${can&&!full?'can':''}" data-do="buy-${key}" ${!can||full?'disabled':''}><span>${full?'Fully upgraded':can?'Upgrade':'Need alloy'}</span>${full?icon('check'):'<b>'+icon('hex')+price+'</b>'}</button></article>`
  }).join('')}</div></div>`
}
export function pause(g:Game){
  const m=g.story.active()
  return `<section class="pause shade"><div class="pause-stack"><div class="eyebrow"><i></i>Expedition paused</div>
    <h1>${g.story.location}</h1><div class="mono">${timeText(g.playtime)} &nbsp; / &nbsp; ${g.settings.difficulty}</div>
    <nav>${[['resume','Resume','play'],['map','Map','map'],['journal','Journal','book'],['gear','Suit','shield'],['photo','Photo mode','photo'],['guide','Field guide','controls'],['settings','Settings','gear'],['title-save','Save & exit','exit']].map(([a,l,i])=>btn(a,icon(i)+'<span>'+l+'</span>'+icon('next'),'pause-row')).join('')}</nav>
    </div><div class="pause-info"><div class="eyebrow">${icon('diamond')} ${m?.title||'Meridian'}</div>
    <h3>${m?.goal||'Free exploration'}</h3>
    <div class="pause-mini"><span>${icon('hex')} ${amount(g.p.alloy)} alloy</span><span>${icon('pin')} ${SITES.filter(t=>g.has('site-'+t.id)).length} / ${SITES.length} discovered</span></div>
    ${btn('checkpoint','Return to checkpoint '+icon('next'),'text-btn')}</div>
    <div class="foot-close">${keys('Esc','Resume')}</div></section>`
}
export const modal=(kicker:string,title:string,body:string,actions:string,cls='')=>`<div class="modal shade ${cls}"><div class="dialog"><div class="eyebrow"><i></i>${kicker}</div>
  <h2>${title}</h2><p>${body}</p><div class="dialog-actions">${actions}</div></div></div>`
export const credits=()=>modal('Credits','AAYUX: Fallen Orbit',`<b class="accent">Created by Aayush Kumar Shrivastav</b><br><br>Original 3D models, a procedural score and custom WebGL shaders. Built with Three.js.<br><br>Sky and terrain textures by Poly Haven contributors. Title artwork made with ImageGen. Typefaces include Space Grotesk, Barlow Condensed and IBM Plex Mono. Full credits accompany the game.`,action('back','Return','back'))
export function dialogue(d:Dialogue,index:number){
  const end=index===d.text.length-1
  const npc=ROSTER.find(n=>n.id===d.speaker)
  return `<section class="dialogue"><div class="letterbox top"></div><div class="letterbox bottom"></div>
    <div class="dialogue-text">
    <div class="talker"><span>${names(d.speaker)}</span><i></i>${npc?.role||'Pioneer channel'}</div>
    <p>${d.text[index]}</p>
    <div class="dialogue-footer"><div class="dots">${d.text.map((_,i)=>'<b class="'+(i===index?'current':'')+'"></b>').join('')}</div>
     ${btn('next-line',keycap('E')+(end?d.accept||'Leave':'Continue')+icon('next'),'advance')}</div></div>
    ${btn('back',keys('Esc','Leave'),'dialogue-back')}</section>`
}
export function tuning(id:string,dials:number[],current:number){
  const n=Number(id.at(-1))
  const answer=solutions[n]
  const match=answer.every((v,i)=>v===dials[i])
  return `<div class="modal shade"><div class="dialog tune"><div class="eyebrow">${icon('wave')} Wind collector 0${n+1}</div>
    <h2>Match the signal</h2><p>Adjust each amber frequency to match the cyan reference. Use the arrows or select a step.</p>
    <div class="dials">${dials.map((a,i)=>`<div class="tune-row ${i===current?'focus':''} ${a===answer[i]?'matched':''}">
      <span>0${i+1}</span>${btn('dec-'+i,icon('back'),'dial-key','Decrease channel '+(i+1))}
      <div class="dial-bars">${[1,2,3,4,5,6].map(v=>btn('dial-'+i+'-'+v,'<i></i><b></b>',(a===v?'freq ':'')+(answer[i]===v?'ref':''),'Set channel '+(i+1)+' to '+v)).join('')}</div>
      ${btn('inc-'+i,icon('next'),'dial-key','Increase channel '+(i+1))}
      ${icon(answer[i]===a?'check':'wave')}</div>`).join('')}</div>
      <div class="dialog-actions">${btn('back','Cancel','text-btn')}<button class="action primary" type="button" data-do="sync" ${match?'':'disabled'}>Synchronize ${icon('wave')}</button></div></div></div>`
}
export function choice(){
  return modal('The Meridian','A single charge','The Ardent has time for one burn. The ring can lift the cradle to safety, but the signal will silence the gliders. Or sever the ring and guide the sleepers down to a life on the islands.',
    action('ending-lift','Lift the Ardent','jet')+action('ending-silence','Sever the ring','pulse',false),'choice')
}
export function ending(g:Game){
  const lift=g.has('lift')
  return `<section class="epilogue"><div class="epilogue-inner">
    <div class="eyebrow"><i></i>AAYUX: Fallen Orbit &nbsp; / &nbsp; Expedition complete</div>
    <h1>${lift?'A second sunrise':'The quiet shore'}</h1>
    <p>${lift?'The cradle rises above the broken ring. One by one, twelve thousand cabin lights come on. Down below, Iona opens a channel and waits for the first glider to sing again.':'At dawn, the first lifeboats settle in the shallows. The sky goes still. A lone glider calls across the bay, and twelve thousand strangers hear their new home answer.'}</p>
    <div class="endstats"><span>${timeText(g.playtime)}<b>Duration</b></span><span>${g.stats.kills}<b>Machines</b></span><span>${(g.stats.distance/1000).toFixed(2)} km<b>Explored</b></span></div>
    <div class="dialog-actions">${action('resume','Keep exploring')}${action('title-save','Main menu','exit',false)}</div></div></section>`
}
export const photoUI=(hidden:boolean,exposure:number,fov:number)=>hidden?'':`<div class="photo-overlay">
  <div class="photo-head">${icon('photo')} Photo mode</div><div class="photo-readout">FOV ${Math.round(fov)}° &nbsp; / &nbsp; EXP ${exposure.toFixed(1)}</div>
  <div class="photo-actions">${action('shutter','Save photo','photo')}${action('clean','Hide UI','full',false)}${action('resume','Exit','exit',false)}</div>
  <div class="photo-info">Drag to orbit &nbsp; · &nbsp; Scroll to zoom &nbsp; · &nbsp; [ ] Exposure &nbsp; · &nbsp; H Hide &nbsp; · &nbsp; Esc Return</div></div>`
