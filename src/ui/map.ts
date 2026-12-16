import { Game } from '../game/game'
import { site, SITES, type SiteId } from '../world/atlas'
import { WAYSTATIONS } from '../world/settlements'
import { EXTENT,BOUNDARY } from '../world/land'
import { icon,action,btn,keys,keycap } from './icons'
import { clamp,dist,vec,sin,cos,PI,TAU,abs,min,max,sq,random,distanceText,mix,type Point } from '../core/math'
import type { MissionId } from '../game/profile'
export const mapMarkup=()=>`<div id="mapstage"><canvas id="map-canvas" tabindex="-1" aria-label="Interactive map of the Pale Meridian"></canvas>
<div class="map-controls">${btn('zoom-in',icon('plus'),'icon-btn','Zoom in')}${btn('zoom-out',icon('minus'),'icon-btn','Zoom out')}${btn('center',icon('compass'),'icon-btn','Find pilot')}</div>
<div class="map-hint"><span>Click to place waypoint</span><span>Drag to pan</span><span>Scroll to zoom</span></div>
<div class="map-inspector" id="inspector"></div></div>`
function symbol(c:CanvasRenderingContext2D,x:number,y:number,fill:string,diamond:boolean,r:number){
  c.save();c.translate(x,y)
  if(diamond)c.rotate(PI/4)
  c.fillStyle='#07171d';c.strokeStyle=fill
  c.lineWidth=1.55
  c.beginPath()
  if(diamond)c.rect(-r,-r,r*2,r*2);else c.arc(0,0,r,0,TAU)
  c.fill();c.stroke()
  c.fillStyle=fill
  c.fillRect(-r*.43,-r*.43,r*.86,r*.86)
  c.restore()
}
export class Chart {
  canvas!:HTMLCanvasElement
  ctx!:CanvasRenderingContext2D
  terrain?:HTMLCanvasElement
  scale=1
  center=vec()
  zoom=1
  selected?:SiteId
  g!:Game
  w=0;h=0;pan=0
  markers:{x:number,y:number,id:SiteId}[]=[]
  start?:{x:number,y:number,cx:number,cz:number,move:boolean}
  hover?:SiteId
  touches=false
  build(){
    const map=document.createElement('canvas')
    const N=1192
    map.width=map.height=N
    const c=map.getContext('2d')!
    const image=c.createImageData(N,N),px=image.data,land=this.g.world.land,rng=random(14)
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const X=(x/N-.5)*2*EXTENT,Z=(y/N-.5)*2*EXTENT
      const h=land.height(X,Z)
      const shade=clamp((land.height(X+3,Z+3)-land.height(X-3,Z-3))*.049,-.39,.33)
      const contour=(Math.round(h+1.7)%10===0)?1:0
      const r=clamp(h/144),n=(rng()-.5)*9
      const i=(x+y*N)*4
      if(h<0){
        const a=(1+max(-1,h/25))**1.63
        px[i]=9+8*a+n*.51
        px[i+1]=25+33*a+n*.51
        px[i+2]=35+32*a+n*.51
      }else{
        const factor=(.826+shade+.121*contour)
        const beach=h<1.94?29:0
        px[i]=(50+r*111+beach)*factor+n
        px[i+1]=(105+r*72+beach)*factor+n
        px[i+2]=(108+r*69+beach)*factor+n
      }
      px[i+3]=255
    }
    c.putImageData(image,0,0)
    this.terrain=map
  }
  mount(g:Game,focus?:SiteId){
    this.g=g;this.selected=focus;this.hover=undefined
    this.start=undefined;this.zoom=1;this.center.set(0,0,0)
    this.canvas=document.getElementById('map-canvas') as HTMLCanvasElement
    this.ctx=this.canvas.getContext('2d')!
    if(!this.terrain)this.build()
    this.resize()
    this.panel()
    this.canvas.addEventListener('wheel',e=>{
      e.preventDefault();this.magnify(Math.exp(-e.deltaY*.00127),e.offsetX,e.offsetY)
    },{passive:false})
    this.canvas.addEventListener('pointerdown',e=>{
      this.canvas.setPointerCapture(e.pointerId)
      this.start={x:e.offsetX,y:e.offsetY,cx:this.center.x,cz:this.center.z,move:false}
    })
    this.canvas.addEventListener('pointermove',e=>{
      if(this.start){
        const dx=(e.offsetX-this.start.x),dy=(e.offsetY-this.start.y)
        if(abs(dx)+abs(dy)>4||this.start.move){
          this.start.move=true
          this.center.x=clamp(this.start.cx-dx/this.scale,-1080,1080)
          this.center.z=clamp(this.start.cz-dy/this.scale,-1080,1080)
          this.render()
        }
      }else{
        const prev=this.hover
        this.hover=this.find(e.offsetX,e.offsetY)
        this.canvas.style.cursor=this.hover?'pointer':'crosshair'
        if(prev!==this.hover)this.render()
      }
    })
    this.canvas.addEventListener('pointerup',e=>{
      const tap=this.start&&!this.start.move
      this.start=undefined
      if(!tap)return
      this.selected=this.find(e.offsetX,e.offsetY)
      if(!this.selected){
        const x=clamp(this.center.x+(e.offsetX-this.w/2)/this.scale,-BOUNDARY,BOUNDARY)
        const z=clamp(this.center.z+(e.offsetY-this.h/2)/this.scale,-BOUNDARY,BOUNDARY)
        g.marker=g.world.land.at(x,z,1.5);g.dirty=true
      }
      this.change()
    })
    this.canvas.addEventListener('pointercancel',()=>this.start=undefined)
  }
  change(){this.g.sound('ui');this.panel();this.render()}
  find(x:number,y:number){
    const point=this.markers.find(m=>Math.hypot(m.x-x,m.y-y)<17)
    return point?.id
  }
  resize(){
    if(!this.canvas?.isConnected)return
    const {width,height}=this.canvas.getBoundingClientRect()
    this.w=width;this.h=height
    const dpr=min(devicePixelRatio,2)
    this.canvas.width=width*dpr;this.canvas.height=height*dpr
    this.ctx.setTransform(dpr,0,0,dpr,0,0)
    this.render()
  }
  magnify(value:number,x=this.w*.5,y=this.h*.5){
    const next=clamp(this.zoom*value,.81,5.36)
    this.center.x+=(x-this.w/2)*(1-this.zoom/next)/this.scale
    this.center.z+=(y-this.h/2)*(1-this.zoom/next)/this.scale
    this.zoom=next;this.render()
  }
  handle(name:string){
    if(name==='zoom-in')this.magnify(1.32)
    if(name==='zoom-out')this.magnify(1/1.32)
    if(name==='center'){this.center.copy(this.g.p.pos);this.zoom=1.98}
    if(name==='unpin'){this.g.marker=undefined;this.selected=undefined;this.g.dirty=true}
    if(name==='pin'&&this.selected){
      const p=site(this.selected);this.g.marker=this.g.world.land.at(p.x,p.z,1.53);this.g.dirty=true
    }
    if(name.startsWith('maploc-')){
      this.selected=name.slice(7) as SiteId
    }
    this.change()
  }
  panel(){
    const g=this.g,loc=this.selected?site(this.selected):undefined
    const active=g.story.active()
    const done=g.has('site-'+loc?.id)
    const can=loc&&g.canTravel(loc.id)
    const list=WAYSTATIONS.filter(([id])=>g.has('site-'+id))
    const panel=document.getElementById('inspector')
    if(!panel)return
    const destination:Partial<Record<SiteId,MissionId>>={rise:'fall',pod:'fall',haven:'fall',choir:'wind',kiln:'fire',lens:'ice',crown:'end',race:'race',watch:'survey',spire:'survey',garden:'rescue',wreck:'salvage'}
    const mission=loc?g.story.missions().find(m=>m.id===destination[loc.id]):undefined
    const tracked=active?.markers[0]
    panel.innerHTML=`<div class="eyebrow">${loc?(done?'Discovered':'Unexplored'):g.marker?'Custom waypoint':'Destination'}</div>
      <h2>${loc?loc.name:g.marker?'Waypoint':active?.title??'Pale Meridian'}</h2>
      <div class="map-note">${loc?distanceText(dist(g.p.pos,loc))+' away':g.marker?distanceText(dist(g.p.pos,g.marker))+' away':active?.goal||'Free exploration'}</div>
      <div class="map-actions">
      ${loc?btn('pin',icon('pin')+' Set waypoint','action'):''}
      ${mission&&mission.available&&!mission.done?btn('track-'+mission.id,icon('diamond')+' Track mission','action'):''}
      ${g.marker?btn('unpin',icon('cross')+' Clear waypoint','action'):''}
      ${loc&&can?action('travel-'+loc.id,'Fast travel','travel'):''}
      ${!can&&loc&&WAYSTATIONS.some(([id])=>id===loc.id)?'<p class="muted">'+(done?'Transit unavailable during an encounter or a race.':'Visit this station to unlock fast travel.')+'</p>':''}
      </div>
      <div class="map-legend">
      <span>${icon('new','cyan')} Pilot</span><span>${icon('diamond','accent')} Objective</span>
      <span>${icon('travel')} Station</span><span>${icon('pin','cyan')} Waypoint</span></div>
      ${list.length?`<div class="map-stop-head mono">Travel network</div><div class="stop-list">${list.map(([id])=>btn('maploc-'+id,site(id).name+icon('next'),id===loc?.id?'on':'')).join('')}</div>`:''}`
  }
  render(){
    const {ctx:c,w,h,g,center}=this
    if(!w||!h)return
    const s=this.scale=min(w,h)*this.zoom/2150
    const cx=w/2-center.x*s,cy=h/2-center.z*s
    const pos=(p:Point)=>[p.x*s+cx,p.z*s+cy]
    c.fillStyle='#091923';c.fillRect(0,0,w,h)
    c.drawImage(this.terrain!,cx-EXTENT*s,cy-EXTENT*s,2*EXTENT*s,2*EXTENT*s)
    c.font='500 10px Plex';c.textAlign='center'
    for(let i=-4;i<=4;i++){
      const x=cx+i*250*s,y=cy+i*250*s
      c.strokeStyle='#82c9e025';c.lineWidth=1
      c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.moveTo(0,y);c.lineTo(w,y);c.stroke()
      c.fillStyle='#87a9b3a8';c.fillText(String.fromCharCode(69+i),x+3,15);c.fillText(String(5+i),14,y-1)
    }
    c.lineWidth=1;c.setLineDash([6,6]);c.strokeStyle='#ffc49769';c.strokeRect(cx-BOUNDARY*s,cy-BOUNDARY*s,BOUNDARY*s*2,BOUNDARY*s*2)
    c.setLineDash([])
    const [px,py]=pos(g.p.pos)
    const list=g.story.markers()
    this.markers=[]
    c.font='600 '+clamp(min(w,h)/49,11,17)+'px Space'
    c.shadowColor='#001014';c.shadowBlur=4;c.shadowOffsetY=1
    for(const t of SITES){
      const [x,y]=pos(t)
      const selected=this.selected===t.id||this.hover===t.id
      const known=g.has('site-'+t.id)
      const active=list.some(m=>dist(m.pos,t)<t.width&&SITES.every(s=>s===t||dist(m.pos,t)<=dist(m.pos,s)))
      this.markers.push({x,y,id:t.id})
      const col=selected?'#ffbf74':active?'#ffab58':known?'#8dfaff':'#a7bfc6'
      symbol(c,x,y,col,active,selected?10:7)
      if(t.id!=='pod'||selected||this.zoom>2){
        c.fillStyle=col;c.fillText(t.name,x,y+(t.id==='rise'?25:-15))
      }
      if(selected){
        c.strokeStyle=col;c.beginPath();c.arc(x,y,16,0,TAU);c.stroke()
      }
    }
    for(const m of list){
      const [x,y]=pos(m.pos)
      const col=m.kind==='custom'?'#8fffff':'#ffbc72'
      c.save();c.setLineDash([4,6]);c.strokeStyle=col+'ab'
      c.beginPath();c.moveTo(px,py);c.lineTo(x,y);c.stroke();c.restore()
      symbol(c,x,y,col,true,5)
    }
    c.save();c.translate(px,py);c.rotate(g.p.yaw)
    c.beginPath();c.moveTo(0,-14);c.lineTo(9,10);c.lineTo(0,5);c.lineTo(-9,10);c.closePath()
    c.fillStyle='#efffff';c.fill();c.strokeStyle='#071b20';c.lineWidth=2;c.stroke();c.restore()
    c.shadowBlur=0;c.shadowOffsetY=0
    c.font='500 11px Plex';c.fillStyle='#cbebf0'
    const length=this.zoom>2?100:250
    const start=28,y=h-31
    c.fillRect(start,y,length*s,2);c.fillRect(start,y-4,1,6);c.fillRect(start+length*s,y-4,1,6)
    c.fillText(length+' m',start+length*s/2,y-9)
    c.fillText('N',w-31,29);c.beginPath();c.moveTo(w-31,34);c.lineTo(w-25,52);c.lineTo(w-31,49);c.lineTo(w-37,52);c.closePath();c.fill()
  }
}
