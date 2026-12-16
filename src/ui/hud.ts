import {icon,keycap,keys,mark} from './icons'
import {clamp,sin,cos,abs,min,max,pad,PI,TAU,wrap,dist,d2,vec,bearing,distanceText,type V3,smooth,DEG} from '../core/math'
import {EMITTERS,type Signal,type RadioVoice} from '../game/profile'
import type {Game} from '../game/game'
import type {Marker} from '../game/story'
import type {PerspectiveCamera} from 'three'
import { clockTime } from '../world/weather'
import {ROSTER} from '../world/settlements'

export const names=(speaker:RadioVoice)=>ROSTER.find(p=>p.id===speaker)?.name??(speaker==='kite'?'Kite':'Pilot')
const amber='#ffb16c',ice='#82f8ff',white='#f7fcfc',crimson='#ff6946',muted='#d0e2ea'
const hudHTML=`
  <div class="hud-edge"></div>
  <div class="quest"><div class="q-head">${icon('diamond')}<span id="q-title"></span></div><div class="q-info"><span id="q-text"></span><span id="q-count"></span></div></div>
  <div class="top-label"><div id="where"></div><div class="region-meta"><span id="clock"></span><b></b>${keycap('M')} Map</div></div>
  <div id="bossbar"></div>
  <div class="life">
    <div class="life-main"><div class="pilot-symbol">${mark}</div><div class="life-lines">
      <div class="vitals"><span>${icon('shield')}<b id="shield-n">75</b></span><span>${icon('health')}<b id="hp-n">100</b></span></div>
      <div class="v-track shield"><span id="shield"></span></div>
      <div class="v-track hp"><span id="hp"></span></div>
    </div></div>
    <div class="abilities"><div id="pulse-h"></div><div id="dash-h"></div><div id="heal-h"></div></div>
  </div>
  <div id="tool"></div>
  <div id="boost"><div class="boost-inner"><div id="boost-level"></div></div><div id="boost-key"></div></div>
  <div id="prompt"></div>
  <div id="hint"></div>
  <div id="subtitle"></div>
  <div id="news"></div>
  <div id="loot"></div>
  <div id="saved"></div>
  <div id="perf"></div>`
const $=(id:string)=>document.getElementById(id)!
function html(id:string,value:string){
  const e=$(id)
  if(e.dataset.last!==value){e.innerHTML=value;e.dataset.last=value}
}
function fill(id:string,value:number){$(id).style.transform='scaleX('+clamp(value)+')'}
function diamond(c:CanvasRenderingContext2D,x:number,y:number,size:number,color:string,fill=false){
  c.beginPath();c.moveTo(x-size,y);c.lineTo(x,y-size);c.lineTo(x+size,y);c.lineTo(x,y+size);c.closePath()
  c.lineWidth=1.8;c.strokeStyle=color
  c.fillStyle=fill?color:'rgba(7,14,19,.64)'
  c.fill();c.stroke()
}
type Notice={text:string,sub?:string,kind?:string,ttl:number}
type Speech={voice:RadioVoice,text:string,ttl:number}
type FloatText={pos:V3,value:number,ttl:number,crit:boolean}
export class Hud{
  root=$('hud')
  canvas=$('instruments') as HTMLCanvasElement
  ctx=this.canvas.getContext('2d')!
  private w=0;private h=0;private scale=1
  private notices:Notice[]=[]
  private loot:Notice[]=[]
  private speech:Speech[]=[]
  private pop:FloatText[]=[]
  private marks:Marker[]=[]
  private counter=0
  private saved=-1
  private angle=0
  private played=0
  private hintTimer=0
  private lastActive=''
  private scans:Marker[]=[]
  private keyframe=0
  constructor(){
    this.root.innerHTML=hudHTML
    this.show(false)
    this.resize()
  }
  show(visible:boolean){
    this.root.hidden=this.canvas.hidden=!visible
  }
  reset(){
    this.notices=[];this.loot=[];this.speech=[];this.pop=[];this.marks=[];this.counter=0;this.played=0
    this.root.innerHTML=hudHTML;this.lastActive=''
  }
  resize(){
    this.w=window.innerWidth;this.h=window.innerHeight
    const ratio=clamp(devicePixelRatio,1,2)
    this.scale=clamp(min(this.w/1366,this.h/768),.721,1.88)
    this.canvas.width=Math.round(this.w*ratio);this.canvas.height=Math.round(this.h*ratio)
    this.ctx.setTransform(ratio,0,0,ratio,0,0)
  }
  signal(e:Signal){
    if(e.type==='radio')this.speech.push({voice:e.speaker,text:e.text,ttl:Math.max(4.7,e.text.length*.052)})
    if(e.type==='popup')this.pop.push({pos:e.pos.clone(),value:e.value,ttl:.72,crit:e.crit})
    if(e.type==='save')this.saved=1.48
    if(e.type!=='toast')return
    if(e.kind==='loot'){
      this.loot.unshift({...e,ttl:3.23})
      this.loot.length=Math.min(3,this.loot.length)
    }else{
      if(this.notices.some(n=>n.text===e.text))return
      this.notices.push({...e,ttl:e.kind==='story'?4.5:e.kind==='location'?2.91:2.59})
      if(this.notices.length>3)this.notices.shift()
    }
  }
  step(g:Game,camera:PerspectiveCamera,dt:number,fps:number,padActive=false,locked=true){
    this.played+=dt
    this.counter-=dt;this.saved-=dt
    const p=g.p,mode=EMITTERS[p.weapon]
    if(this.counter<=0){
      this.counter=.09
      const mission=g.story.active()
      const name=mission?.title||'Free exploration'
      html('q-title',name)
      html('q-text',mission?.goal||'Explore the Meridian')
      html('q-count',mission?.progress??'')
      this.marks=g.story.markers()
      if(g.clock-g.scanTime<7.2){
        this.scans=g.world.props.filter(o=>!o.dead&&['echo','cache','shard','crate','tether','conduit'].includes(o.kind)&&o.pos.distanceToSquared(p.pos)<9409)
          .map(o=>g.story.marker(o.id,o.kind==='shard'?'Prism':o.kind==='echo'?'Recorder':o.kind==='tether'?'Transit':o.kind==='crate'?'Supply crate':o.kind==='cache'?'Field case':'Bloom','scan'))
      }else this.scans=[]
      const disabled=p.energy<=.01||p.jetLock
      html('boost-key',disabled?'Cooling':p.riding?'Drive':p.jet>.1?'Thrust':'Jets')
      html('where',g.story.location||'Kestrel Rise')
      html('clock',clockTime(g.clock))
      html('hp-n',String(Math.ceil(p.hp)));html('shield-n',String(Math.ceil(p.shield)))
      const ability=(key:string,glyph:string,wait:number,amount?:number)=>`<span class="ability ${wait>0?'cooldown':''}">${icon(glyph)}${wait>0?'<strong>'+Math.ceil(wait)+'s</strong>':keycap(key)}${amount!==undefined?'<b>'+amount+'</b>':''}</span>`
      html('pulse-h',ability(padActive?'LB':'Q','pulse',p.pulseCD))
      html('dash-h',ability(padActive?'B':'F','dash',p.dashCD))
      html('heal-h',ability(padActive?'↑':'H','health',p.patchCD,p.patches))
      if(p.riding){
        html('tool',`<div class="tool-value"><strong>${Math.round(p.speed*3.6)}</strong><em>KM/H</em>${icon('drive')}</div><div class="tool-rule"><i style="width:${clamp(p.speed/(55+g.levels.drive*8))*100}%"></i></div><div class="tool-meta"><span>${keycap(padActive?'RB':'V')} Dismount</span><span>Sparrow</span></div>`)
      }else{
        const charge=String(Math.floor(p.charge)).padStart(2,'0')
        html('tool',`<div class="tool-value"><span class="tool-name">${mode.name}<i>${mode.mode}</i></span>${icon(['emitter','scatter','heavy'][p.weapon])}<strong>${charge}</strong><em>/ ${g.capacity}</em></div><div class="tool-rule"><i style="width:${100*p.charge/g.capacity}%"></i></div><div class="tool-meta"><span class="weapon-slots">${g.has('iona')?[1,2,3].map(i=>'<b class="'+(p.weapon===i-1?'hot':'')+'">'+i+'</b>').join(''):icon('bolt')+' Arc emitter'}</span><span class="${p.reload?'orange':''}">${p.reload?(p.overheat?'Cooling':'Venting'):(keycap(padActive?'RS':'R')+' Vent')}</span></div>`)
      }
      const o=g.story.prompt
      const label=o?o.label:p.hp<52&&p.patches?'Use repair patch':''
      const key=o?.key??(o?'E':'H')
      html('prompt',label?`<div class="interaction">${keycap(padActive?key==='Q'?'LB':key==='E'?'X':'↑':key)}<b>${label}</b></div>`:'')
      html('perf',g.settings.fps?`${Math.round(fps)} FPS`:'')
      let hint=''
      if(g.settings.guides&&!o&&!g.underFire){
        if(!locked&&!padActive&&!matchMedia('(pointer:coarse)').matches)hint=keys('Click','Capture mouse')+keys('Arrows','Look')
        else if(this.played<13&&!g.has('distress'))hint=padActive?keys('LS','Move')+keys('RS','Look')+keys('A','Jump • hold for jets'):keys('W A S D','Move')+keys('Shift','Sprint')+keys('Space','Jump • hold for jets')
        else if(this.played<25&&!g.has('iona'))hint=keys(padActive?'LB':'Q','Field pulse')+keys(padActive?'B':'F','Dash')+keys(padActive?'☰':'Esc','Field guide')
        else if(g.has('iona')&&!g.has('mounted'))hint=keys(padActive?'RB':'V','Summon skimmer')+keys(padActive?'View':'M','Map')+keys(padActive?'→':'J','Missions')
      }
      html('hint',hint)
      const boss=g.combat.boss
      html('bossbar',boss?`<div class="boss ${boss.anchored?'guarded':''}"><span>The Harrow</span><div><i style="width:${boss.hp/boss.stats.hp*100}%"></i></div><small>${boss.anchored?'Shield links  ×  '+g.combat.anchors.length:'Phase  '+['','I','II','III'][boss.bossPhase]}</small></div>`:g.story.race?`<div class="race-time">${g.story.race.time.toFixed(2)}<small> s</small></div>`:'')
    }
    fill('shield',p.shield/g.maxShield);fill('hp',p.hp/100)
    $('hp').style.background=p.hp<39?'#ff6c49':''
    $('boost').style.opacity=p.riding||p.energy<99||p.jet>.07?'1':'0'
    $('boost-level').style.transform='scaleY('+clamp(p.energy/100)+')'
    $('boost-level').style.background=p.jetLock?crimson:''
    this.alerts(g,dt)
    const c=this.ctx,w=this.w,h=this.h,s=this.scale
    c.clearRect(0,0,w,h)
    c.save()
    c.shadowColor='rgba(0,10,15,.91)';c.shadowBlur=4*s;c.shadowOffsetY=1
    c.textAlign='center';c.textBaseline='middle'
    this.compass(g)
    this.waypoints(g,camera)
    this.opponents(g,camera,dt)
    if(!p.riding)this.crosshair(g)
    if(p.hit>.043){
      c.save();c.translate(w*.5,h*.5);c.rotate(wrap(p.hitAngle-p.yaw));c.strokeStyle=crimson
      c.lineWidth=s*4;c.globalAlpha=clamp(p.hit*2.43)
      c.beginPath();c.arc(0,0,119*s,-PI*.58,-PI*.42);c.stroke();c.restore()
    }
    c.restore()
  }
  private alerts(g:Game,dt:number){
    const m=this.notices[0],v=this.speech[0]
    if(m){
      m.ttl-=dt
      if(m.ttl<=0)this.notices.shift()
    }
    if(v){v.ttl-=dt;if(v.ttl<=0)this.speech.shift()}
    for(let i=this.loot.length-1;i>=0;i--){this.loot[i].ttl-=dt;if(this.loot[i].ttl<=0)this.loot.splice(i,1)}
    html('news',m?`<div class="notice ${m.kind??''}">${m.kind==='location'?'':icon(m.kind==='alert'?'target':m.kind==='story'?'star':'info')}<div>${m.text}${m.sub?'<span>'+m.sub+'</span>':''}</div></div>`:'')
    $('news').style.opacity=String(m?clamp(m.ttl*3):0)
    html('subtitle',g.settings.subtitle&&v?`<div class="transcript"><strong>${names(v.voice)}</strong>${v.text}</div>`:'')
    $('subtitle').style.opacity=String(v?clamp(v.ttl*3):0)
    html('loot',this.loot.map(l=>`<div class="take">${icon('hex')}<b>${l.text}</b><span>${l.sub||''}</span></div>`).join(''))
    html('saved',this.saved>0?icon('save')+' Saved':'')
  }
  private compass(g:Game){
    const c=this.ctx,w=this.w,s=this.scale,x=w*.5,y=this.h*.049
    const width=min(w*.174,212*s),yaw=g.camera.yaw
    c.save()
    const labels=['N','NE','E','SE','S','SW','W','NW']
    c.font='600 '+(11.3*s)+'px Space'
    for(let i=0;i<72;i++){
      const d=wrap(i*PI/36-yaw)
      if(abs(d)>1.204)continue
      const px=x+d*width/1.204
      c.globalAlpha=clamp((1.21-abs(d))*3.37)
      if(i%9===0){
        c.fillStyle=i===0?amber:white
        c.fillText(labels[i/9],px,y-2*s)
      }else{
        c.fillStyle=white;c.fillRect(px,y+3*s,1.11*s,i%3===0?-7*s:-3.23*s)
      }
    }
    c.globalAlpha=1;c.fillStyle=amber
    c.beginPath();c.moveTo(x-4*s,y+14*s);c.lineTo(x+4*s,y+14*s);c.lineTo(x,y+9*s);c.fill()
    for(const m of this.marks){
      const d=wrap(bearing(g.p.pos,m.pos)-yaw)
      if(abs(d)>1.23)continue
      diamond(c,x+d*width/1.204,y-14*s,3.12*s,m.kind==='custom'?ice:amber,true)
    }
    for(const e of g.combat.enemies)if(e.isAlert&&e.active&&e.alive){
      const d=wrap(bearing(g.p.pos,e.pos)-yaw)
      if(abs(d)<1.24)diamond(c,x+d*width/1.204,y+10*s,2.81*s,crimson,true)
    }
    c.restore()
  }
  private waypoints(g:Game,camera:PerspectiveCamera){
    const c=this.ctx,w=this.w,h=this.h,s=this.scale
    const tracked=this.marks
    const friends=g.story.crew.filter(a=>dist(a.pose.pos,g.p.pos)<37&&!tracked.some(m=>m.id===a.id)).map(n=>g.story.marker(n.id,n.name,'friend'))
    const screenPoints:{x:number,y:number}[]=[]
    const list=[...tracked,...friends,...this.scans]
    list.sort((a,b)=>+(!tracked.includes(a))-+(!tracked.includes(b))||a.pos.distanceToSquared(g.p.pos)-b.pos.distanceToSquared(g.p.pos))
    for(const m of list){
      const custom=m.kind==='custom',friend=m.kind==='friend',scan=m.kind==='scan'
      const danger=m.kind==='danger',r=m.pos.distanceTo(g.p.pos)
      if(danger&&r<85)continue
      const p=m.pos.clone().project(camera)
      let x=(p.x+1)*.5*w,y=(1-p.y)*.5*h
      const off=p.z>1||p.z< -1||abs(p.x)>.913||abs(p.y)>.71
      if(off&&(scan||friend||screenPoints.length&&list.length>4))continue
      const color=custom?ice:scan?'#7dffdf':danger?crimson:friend?'#ebfefe':m.kind==='side'?'#9eeaff':amber
      c.save()
      if(off){
        const a=wrap(bearing(g.p.pos,m.pos)-g.camera.yaw)
        x=w*.5+clamp(sin(a)*1.7,-1,1)*w*.445
        y=h*.5+clamp(-cos(a),-.77,.78)*h*.372
        if(p.z<1&&abs(p.y)>.71){x=clamp((p.x+1)*w*.5,w*.094,w*.906);y=p.y>0?h*.168:h*.754}
        c.save();c.translate(x,y);c.rotate(Math.atan2(y-h*.5,x-w*.5));c.strokeStyle=color;c.lineWidth=2*s
        c.beginPath();c.moveTo(13*s,-5*s);c.lineTo(18*s,0);c.lineTo(13*s,5*s);c.stroke();c.restore()
      }
      if(!off&&!friend&&!scan&&abs(x-w*.424)<w*.083&&y>h*.374&&y<h*.842)y=h*.374
      if(screenPoints.some(q=>abs(q.x-x)<(scan?49:69)*s&&abs(q.y-y)<35*s)){c.restore();continue}
      screenPoints.push({x,y})
      if(!off&&!scan&&!friend&&r>4.35){
        const grad=c.createLinearGradient(x,y-4,x,y+32*s)
        grad.addColorStop(0,color);grad.addColorStop(1,'transparent')
        c.fillStyle=grad;c.fillRect(x-.67,y,1.35,35*s)
        y-=5*s
      }
      if(friend){
        c.strokeStyle=color;c.lineWidth=1.49*s
        c.beginPath();c.arc(x,y,5.06*s,0,TAU);c.stroke()
        c.fillStyle=color;c.beginPath();c.arc(x,y,1.3*s,0,TAU);c.fill()
      }else{
        const radius=scan?5.3:off?8:10.7
        diamond(c,x,y,s*radius,color)
        diamond(c,x,y,s*(scan?1.38:3.34),color,true)
      }
      const showName=(friend&&r<9)||(!friend&&!off&&(r<23||abs(x-w*.5)<107*s)&&(!scan||r<17))
      const text=friend?(showName?m.name:''):(showName?m.name+'   ':'')+distanceText(r)
      if(text&&(!scan||r<34)){
        c.fillStyle=white;c.font='600 '+(scan?10:12.1)*s+'px Space'
        c.fillText(text,clamp(x,60*s,w-60*s),y-(friend?16:21)*s)
      }
      c.restore()
    }
  }
  private opponents(g:Game,camera:PerspectiveCamera,dt:number){
    const c=this.ctx,w=this.w,h=this.h,s=this.scale
    for(const e of g.combat.enemies){
      if(!e.active||!e.alive||e.kind==='warden')continue
      const target=e===g.combat.target.enemy,range=e.pos.distanceTo(g.p.pos)
      if(!target&&range>77)continue
      const point=e.pos.clone()
      point.y+=e.radius+.71
      point.project(camera)
      if(point.z>1||abs(point.x)>1||abs(point.y)>1){
        if(!e.isAlert||range>56)continue
        c.save();c.translate(.5*w,.5*h);c.rotate(wrap(bearing(g.p.pos,e.pos)-g.camera.yaw))
        c.strokeStyle=crimson;c.lineWidth=2.6*s;c.globalAlpha=.92
        c.beginPath();c.moveTo(-5*s,-142*s);c.lineTo(0,-149*s);c.lineTo(5*s,-142*s);c.stroke()
        c.restore();continue
      }
      const x=w*.5*(1+point.x),y=h*.5*(1-point.y),bar=clamp(1200/range,39,94)*s
      if(!e.visible&&!target&&!e.isAlert&&g.clock-g.scanTime>5)continue
      c.save()
      c.fillStyle='#100e13ad';c.fillRect(x-bar/2-1,y-3*s-1,bar+2,3*s+2)
      c.fillStyle=e.stun>0?ice:crimson;c.fillRect(x-bar/2,y-3*s,bar*e.hp/e.stats.hp,3*s)
      if((target||range<27||e.wind>0)&&!e.anchor){
        c.font='600 '+11*s+'px Space';c.fillStyle=e.wind>0?amber:white
        c.fillText(e.stun>0?'Stunned':e.stats.name,x,y-12*s)
      }
      c.restore()
    }
    for(let i=this.pop.length-1;i>=0;i--){
      const m=this.pop[i]
      m.ttl-=dt;m.pos.y+=dt*1.59
      if(m.ttl<=0){this.pop.splice(i,1);continue}
      const point=m.pos.clone().project(camera)
      if(point.z>1)continue
      c.save()
      c.font='600 '+s*(m.crit?21:17)+'px Barlow';c.globalAlpha=clamp(m.ttl*3)
      c.fillStyle=m.crit?amber:white
      c.fillText(String(m.value),w*.5*(1+point.x)+27*s,h*.5*(1-point.y)-27*s*(1.-m.ttl))
      c.restore()
    }
  }
  private crosshair(g:Game){
    const c=this.ctx,w=this.w,h=this.h,s=this.scale,p=g.p
    const enemy=Boolean(g.combat.target?.enemy),guarded=g.combat.target?.enemy?.anchored
    const hit=g.combat.mark>0,killed=g.combat.killed>0
    c.save();c.translate(.5*w,.5*h);c.scale(s,s)
    c.lineWidth=1.54;c.strokeStyle=c.fillStyle=guarded?'#d5adff':enemy?crimson:white
    if(guarded){
      c.beginPath();c.moveTo(-4,-12);c.lineTo(-4,-16);c.arc(0,-16,4,PI,TAU);c.lineTo(4,-12);c.stroke()
      c.fillRect(-6,-13,12,8)
    }
    c.beginPath();c.arc(0,0,1.73,0,TAU);c.fill()
    const gap=6.8+p.recoil*10.3+(p.weapon===1?5.9:0)-p.aim*2.31
    for(let i=0;i<4;i++){
      c.rotate(PI/2)
      c.globalAlpha=.87;c.beginPath();c.moveTo(gap,0);c.lineTo(gap+4.67,0);c.stroke()
    }
    if(p.reload>0){
      const value=1-p.reload/(p.overheat?1.71:1.13)
      c.strokeStyle=amber;c.beginPath();c.arc(0,0,24,-PI/2,TAU*value-PI/2);c.stroke()
      c.fillStyle=white;c.font='500 10px Plex';c.fillText(p.overheat?'OVERHEAT':'VENTING',0,39)
    }
    if(hit||killed){
      c.strokeStyle=killed?crimson:g.combat.crit?amber:white;c.rotate(PI*.25)
      for(let i=0;i<4;i++){
        c.rotate(PI/2)
        c.beginPath();c.moveTo(5,0);c.lineTo(killed?17:12,0);c.stroke()
      }
    }
    c.restore()
  }
}
