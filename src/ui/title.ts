import {keys,keycap,icon,mark,wordmark,btn} from './icons'
import type {Save} from '../game/profile'
import {region,site} from '../world/atlas'
import {timeText} from '../core/math'
export function title(saved:Save|undefined,volume:number){
  const options=[
    ...(saved?[['continue','Continue','play']]:[]),
    ['new','New expedition','new'],
    ['guide','Field guide','book'],
    ['settings','Settings','gear'],
    ['credits','Credits','award']
  ]
  return `<section id="title" class="title">
    <div class="keyart"></div><div class="title-shade"></div>
    <div class="wind-dust" aria-hidden="true">${Array.from({length:42},(_,i)=>
      '<i style="--k:'+i+';left:'+((23*i+13)%97)+'%;top:'+((71*i+1)%97)+'%;animation-delay:-'+(3+i*.76)+'s;animation-duration:'+(9+i%19)+'s"></i>').join('')}</div>
    <div class="title-content">
      <div class="brand" role="heading" aria-level="1" aria-label="AAYUX: Fallen Orbit">${wordmark}<div class="subtitle"><i></i><span>Fallen Orbit</span><i></i></div></div>
      <nav class="menu-list" aria-label="Main menu">
      ${options.map(([a,name,glyph],i)=>btn(a,`${icon(glyph)}<span>${name}</span>${icon('next','end-icon')}`,'menu-option '+(i===0?'selected':''))).join('')}
      </nav>
      ${saved?`<div class="save-detail">${icon('save')}<span>${site(saved.checkpoint)?.name??'Kestrel Rise'}</span><b></b>${timeText(saved.playtime)}</div>`:''}
    </div>
    <div class="title-foot">
      <div class="keyhelp"><span class="keyset"><span>${keycap('↑')} ${keycap('↓')}</span> Navigate</span>${keys('Enter','Select')}</div>
      <div class="quick">${btn('mute',icon(volume?'audio':'mute'),'icon-btn',volume?'Mute':'Unmute')}${btn('full',icon(document.fullscreenElement?'small':'full'),'icon-btn','Toggle fullscreen')}<span class="vertical"></span><span class="version">V 1.0.0</span></div>
    </div>
  </section>`
}
export const loadScreen=()=>`<div class="loader"><div class="load-mark" aria-label="AAYUX: Fallen Orbit">${wordmark}<div class="load-sub">Fallen Orbit</div></div><div class="load-credit">Created by Aayush Kumar Shrivastav</div><div class="load-center"><div class="load-text"><span>Entering the Meridian</span><span id="percent">00%</span></div><div class="progress"><span></span></div></div></div>`
export const intro=()=>`<div class="letterbox top"></div><div class="letterbox bottom"></div>
  <div class="chapter"><div class="eyebrow"><i></i>Chapter 01</div><h1>Afterfall</h1><div class="mono">Kestrel Rise &nbsp; / &nbsp; Pale Meridian</div></div>
  <div class="skip">${keys('Space','Skip')}</div>`
