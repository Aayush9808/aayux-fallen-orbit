import * as T from 'three'
import { type Signal,type FxId } from '../game/profile'
import { type V3,vec,random,sin,cos,sqrt,sq,clamp,damp,TAU,PI,max,min,dist,forward,d2 } from '../core/math'
import type { Game } from '../game/game'
import { C,Kit,instance,layers,place,group } from './kit'
import type { Environment } from './env'
import type { Pilot } from '../actors/pilot'
import { seaLevel } from '../world/sea'
type Part={pos:V3,v:V3,age:number,life:number,color:T.Color,size:number,g:number,style:number,rotation:number}
type Trace={a:V3,b:V3,age:number,life:number,col:T.Color,width:number}
type Flash={pos:V3,age:number,scale:number}
const color=new T.Color(),matrix=new T.Matrix4(),q=new T.Quaternion(),yAxis=vec(0,1,0),tmp=vec(),tempV=vec(),scale=vec()
const FX={
  impact:[12,9,.063,.37,18,0],blast:[54,16,.126,.88,14,0],sparks:[14,6,.076,.47,7,0],spray:[12,3,.167,.564,12,1],
  dust:[5,1.56,.234,.56,-.45,1],landing:[18,3.456,.39,.81,1,1],pickup:[16,3,.088,1.16,-.33,0],heal:[28,1.5,.129,1.13,-.81,0],
  pulse:[38,10,.091,.48,.5,0],smoke:[3,2,.67,2.04,-.75,1],chip:[28,8,.164,3.41,19,2],confetti:[34,6.38,.148,.72,-.02,0]
}
function batch(scene:T.Scene,geometry:T.BufferGeometry,material:T.Material,max:number){
  const m=new T.InstancedMesh(geometry,material,max)
  m.frustumCulled=false
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  m.count=0
  m.renderOrder=21
  scene.add(m)
  return m
}
function screenMaterial(additive:boolean){
  return new T.ShaderMaterial({
    vertexShader:`
      varying vec2 vUV;
      varying vec3 vTint;
      void main(){
        vec4 p=viewMatrix*vec4(instanceMatrix[3].xyz,1.);
        p.xy+=position.xy*vec2(instanceMatrix[0][0],instanceMatrix[1][1]);
        gl_Position=projectionMatrix*p;
        vUV=uv;
        vTint=instanceColor;
      }`,
    fragmentShader:`
      varying vec2 vUV;
      varying vec3 vTint;
      void main(){
        vec2 uv=(vUV-.5)*2.;
        float d=length(uv);
        float a=${additive?'pow(max(0.,1.-d),2.54)':'(.32*max(0.,1.-d*d))'};
        gl_FragColor=vec4(vTint,a);
      }`,transparent:true,depthWrite:false,blending:additive?T.AdditiveBlending:T.NormalBlending
  })
}
export class Effects{
  rng=random(1007)
  sparks:T.InstancedMesh
  smoke:T.InstancedMesh
  chips:T.InstancedMesh
  beams:T.InstancedMesh
  rounds:T.InstancedMesh
  circles:T.InstancedMesh
  lines:Trace[]=[]
  parts:Part[]=[]
  flashes:Flash[]=[]
  gate:T.Group
  gate2:T.Group
  rain:T.LineSegments
  snow:T.Points
  active=0
  constructor(public scene:T.Scene,public env:Environment,mat:T.Material){
    const plane=new T.PlaneGeometry(1,1)
    this.sparks=batch(scene,plane,screenMaterial(true),2460)
    this.smoke=batch(scene,plane,screenMaterial(false),1600)
    const chip=new Kit().box(0,0,0,1,1,1,C.ivory)
    this.chips=batch(scene,chip.geo(),mat,420)
    this.chips.layers.enable(1)
    const add=new T.MeshBasicMaterial({color:0xffffff,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
    this.beams=batch(scene,new T.CylinderGeometry(1,1,1,5,1,true),add,750)
    this.rounds=batch(scene,new T.SphereGeometry(1,8,6),add,222)
    this.circles=batch(scene,new T.TorusGeometry(1,.014,5,64),add,58)
    this.gate=group(scene)
    this.gate2=group(scene)
    for(const root of [this.gate,this.gate2]){
      root.visible=false
      const scale=root===this.gate?1:.29
      const frame=new Kit()
      frame.ring(0,0,0,12.4,.174,C.teal)
      frame.ring(0,0,.055,12.17,.092,root===this.gate?C.cyan:C.gold)
      for(let i=0;i<26;i++){
        const a=i*TAU/26
        frame.box(sin(a)*11.7,cos(a)*11.7,.08,.17,.89,.136,i%2===0?C.cyan:C.white,0,0,0,-a)
      }
      root.add(frame.mesh(mat,false))
    }
    const rain=new T.BufferGeometry(),snow=new T.BufferGeometry()
    const ra:number[]=[],sn:number[]=[]
    for(let i=0;i<2400;i++){
      const x=this.rng()*60,y=this.rng()*40,z=this.rng()*60
      ra.push(x,y,z,x+.11,y-1.28,z-.08);sn.push(x,y,z)
    }
    rain.setAttribute('position',new T.Float32BufferAttribute(ra,3));snow.setAttribute('position',new T.Float32BufferAttribute(sn,3))
    const weather=(snow:boolean)=>new T.ShaderMaterial({
      uniforms:{uClock:env.u.uClock,uStorm:env.u.uStorm,uDay:env.u.uDay},
      vertexShader:`uniform float uClock;
        varying float strength;
        void main(){
          vec3 p=position+uClock*vec3(${snow?'1.9,-2.,.63':'6.,-44.,-3.7'});
          p=mod(p-vec3(cameraPosition.x,cameraPosition.y,cameraPosition.z),vec3(60.,40.,60.))-vec3(30.,20.,30.);
          strength=1.-smoothstep(13.,31.,length(p));
          gl_Position=projectionMatrix*viewMatrix*vec4(p+cameraPosition,1.);
          gl_PointSize=clamp(51./gl_Position.w,1.,9.);
        }`,
      fragmentShader:`uniform float uStorm,uDay;varying float strength;
        void main(){
          float a=${snow?'(1.-smoothstep(.08,.5,length(gl_PointCoord-.5)))*.73':'uStorm*.27'};
          gl_FragColor=vec4(vec3(.7,.899,.98)*(.34+.66*uDay),a*strength);
        }`,depthWrite:false,transparent:true,blending:T.AdditiveBlending
    })
    this.rain=new T.LineSegments(rain,weather(false))
    this.snow=new T.Points(snow,weather(true))
    this.rain.frustumCulled=this.snow.frustumCulled=false
    scene.add(this.rain,this.snow)
  }
  reset(){this.parts=[];this.flashes=[];this.lines=[];this.env.impact.w=0;this.env.bolt.w=0}
  event(e:Signal,pilot:Pilot,g:Game){
    if(e.type==='trace'){
      let start=pilot.muzzle.clone()
      if(g.camera.hideBody||g.p.wield<.52)start.copy(e.a)
      if(g.camera.hideBody){
        start.copy(g.camera.pos).addScaledVector(g.camera.dir,.632)
        start.x+=.187*cos(g.p.yaw);start.z+=.187*sin(g.p.yaw);start.y-=.158
      }
      this.lines.push({a:start,b:e.b.clone(),age:0,life:.098+e.strength*.026,col:new T.Color(e.color).multiplyScalar(3.1),width:e.strength*.016})
      this.env.bolt.set(start.x,start.y,start.z,2.38*e.strength)
      return
    }
    if(e.type!=='fx')return
    this.emit(e.name,e.pos,e.color,e.scale,e.dir)
  }
  emit(name:FxId,pos:V3,tint:number,size=1,dir?:V3){
    const rng=this.rng
    const [n,speed,radius,life,gravity,style]=FX[name]
    if(name==='blast'||name==='impact'){
      const intensity=name==='blast'?25*size:1.5*size
      if(this.env.impact.w<intensity){
        this.env.impact.set(pos.x,pos.y,pos.z,intensity)
        const c=new T.Color(tint)
        this.env.impactColor.set(c.r,c.g,c.b)
      }
      if(name==='blast')this.flashes.push({pos:pos.clone(),age:0,scale:size*3.76})
    }
    if(this.parts.length>1500&&style!==2)return
    for(let i=0;i<n;i++){
      const angle=rng()*TAU,h=rng()*1.84-.68,r=sqrt(max(0,1-h*h))
      const vel=vec(cos(angle)*r,h,sin(angle)*r).multiplyScalar(speed*(.174+rng()*.859)*min(2,size))
      if(style===2||name==='spray'||name==='landing')vel.y=absNum(vel.y)+1.34
      if(name==='impact'&&dir)vel.addScaledVector(dir,-speed*.47)
      const p=pos.clone()
      if(name==='chip')p.addScaledVector(vel,.08)
      if(name==='heal'||name==='pickup'){p.x+=cos(angle)*.5;p.z+=sin(angle)*.5;vel.y=1.1+rng();vel.x*=.26;vel.z*=.26}
      this.parts.push({pos:p,v:vel,age:0,life:life*(.43+rng()*.69),color:new T.Color(tint).multiplyScalar(style===0?3.6:1),size:radius*size*(.45+rng()),g:gravity,style,rotation:rng()*TAU})
    }
    if(name==='blast'){
      for(let i=0;i<10;i++)this.emit('smoke',pos,0x342e2a,size*1.4)
    }
  }
  billboard(mesh:T.InstancedMesh,pos:V3,tint:T.Color,w:number,h=w){
    if(mesh.count>=mesh.instanceMatrix.count)return
    instance(mesh,mesh.count,pos.x,pos.y,pos.z,w,h,1)
    mesh.setColorAt(mesh.count++,tint)
  }
  line(a:V3,b:V3,tint:T.Color,r:number){
    const m=this.beams
    if(m.count>=m.instanceMatrix.count)return
    const d=tmp.subVectors(b,a),len=d.length()
    if(!len)return
    matrix.compose(tempV.copy(a).lerp(b,.5),q.setFromUnitVectors(yAxis,d.normalize()),scale.set(r,len,r))
    m.setMatrixAt(m.count,matrix);m.setColorAt(m.count++,tint)
  }
  ring(pos:V3,r:number,c:T.Color){
    const m=this.circles
    if(m.count>=m.instanceMatrix.count)return
    instance(m,m.count,pos.x,pos.y,pos.z,r,r,r,0,PI*.5)
    m.setColorAt(m.count++,c)
  }
  update(g:Game,pilot:Pilot,dt:number){
    const {env}=this,p=g.p,t=g.clock
    for(const m of [this.beams,this.smoke,this.rounds,this.circles,this.chips,this.sparks])m.count=0
    env.impact.w=damp(env.impact.w,0,8,dt);env.bolt.w=damp(env.bolt.w,0,25,dt)
    env.pulse.set(g.scanCenter.x,g.scanCenter.y,g.scanCenter.z,(t-g.scanTime)*38)
    const snowy=p.pos.y>93||d2(p.pos.x,p.pos.z,403,-515)<30000
    this.snow.visible=snowy
    this.rain.visible=g.weather.storm>.075&&!snowy
    if(p.jet>.26&&dt>0)for(const source of pilot.nozzle){
      this.billboard(this.sparks,source,color.setRGB(.42,2.8,6),.42,.86)
      if(this.rng()>.67)this.emit('sparks',source,0xa3feff,.201)
    }
    if(p.riding&&p.water&&p.speed>5&&p.pos.y<2.29&&dt>0){
      const stern=p.pos.clone().addScaledVector(forward(p.facing),-1.596);stern.y-=.82
      this.emit('spray',stern,0xd7fcff,.866)
    }
    if(p.swim&&p.speed>1&&this.rng()<.42&&dt>0)this.emit('spray',p.pos.clone().add(vec(0,.912,0)),0xb0eeff,.387)
    if(p.slide>0&&dt>0)this.emit('dust',p.pos,0xa69d78,.63)
    for(let i=this.parts.length-1;i>=0;i--){
      const a=this.parts[i]
      a.age+=dt
      const f=a.age/a.life
      if(f>=1){this.parts[i]=this.parts[this.parts.length-1];this.parts.pop();continue}
      const {pos,v,style}=a
      v.y-=a.g*dt
      pos.addScaledVector(v,dt)
      if(style===2){
        const y=max(-.16,g.world.land.height(pos.x,pos.z))+a.size*.19
        if(pos.y<y){
          pos.y=y;v.y=absNum(v.y)*.338;v.x*=.64;v.z*=.64
          a.rotation*=.724
        }
        const mesh=this.chips
        if(mesh.count<420){
          const r=a.size*(1-smoothFade(f))
          instance(mesh,mesh.count,pos.x,pos.y,pos.z,r,.49*r,r*1.524,a.age*a.rotation*2.41,a.age*a.rotation,.43)
          mesh.setColorAt(mesh.count++,a.color)
        }
      }else if(style===1){
        const r=a.size*(1+2.65*f)*(1-smoothFade(f))
        this.billboard(this.smoke,pos,a.color,r)
      }else{
        const r=a.size*(1-f)
        this.billboard(this.sparks,pos,a.color,r*3.89)
        if(v.lengthSq()>7)this.line(pos,pos.clone().addScaledVector(v,-.024),a.color,r*.128)
      }
    }
    for(let i=this.lines.length-1;i>=0;i--){
      const l=this.lines[i]
      l.age+=dt
      const f=clamp(l.age/l.life)
      if(f>=1){this.lines.splice(i,1);continue}
      const a=l.a.clone().lerp(l.b,f*f)
      this.line(a,l.b,l.col,l.width*(1.-f))
      this.billboard(this.sparks,l.b,l.col,.42*(1.-f))
      this.billboard(this.sparks,l.a,l.col,.62*(1.-f))
    }
    for(let i=this.flashes.length-1;i>=0;i--){
      const a=this.flashes[i];a.age+=dt
      if(a.age>.51){this.flashes.splice(i,1);continue}
      const f=a.age/.51
      this.billboard(this.sparks,a.pos,color.setRGB(9,2.1,.38).multiplyScalar(1-f),a.scale*(1.+f))
      this.ring(a.pos,a.scale*(.2+1.66*f),color.setRGB(2.4,.42,.11).multiplyScalar((1-f)**2))
    }
    for(const b of g.combat.bullets){
      const tint=color.setRGB(4.5,.52,.119)
      instance(this.rounds,this.rounds.count,b.pos.x,b.pos.y,b.pos.z,b.rad*.752)
      this.rounds.setColorAt(this.rounds.count++,tint)
      this.line(b.pos,b.pos.clone().addScaledVector(b.vel,-.061),tint,b.rad*.28)
      this.billboard(this.sparks,b.pos,tint,b.rad*9.14)
    }
    for(const n of g.combat.novas){
      const sec=n.age-n.delay
      if(n.kind==='strike'){
        this.ring(n.pos,n.range,color.setRGB(4,.13,.013))
        this.ring(n.pos,n.range*clamp(-sec/n.delay),color.setRGB(3,1,.32))
        if(sec>0)this.line(n.pos,n.pos.clone().add(vec(0,450,0)),color.setRGB(7.4,.974,.28),1.7-sec*5.)
      }else{
        const rad=sec<0?5+sec*2:sec*29
        this.ring(n.pos.clone().add(vec(0,.7,0)),rad,color.setRGB(4,.55,.13))
      }
    }
    for(const e of g.combat.enemies){
      if(!e.active||!e.alive)continue
      if(e.anchor&&g.combat.boss){
        const tint=color.setRGB(1.38,.42,3.21)
        this.line(e.pos,g.combat.boss.pos,tint,.054)
        this.billboard(this.sparks,e.pos,tint,2.+sin(g.clock*4.1)*.51)
        this.billboard(this.sparks,e.pos.clone().lerp(g.combat.boss.pos,(g.clock*1.14+e.phase)%1),tint,1.38)
      }
      if(e.ally?.alive&&e.brain==='repair')this.line(e.pos,e.ally.pos,color.setRGB(.3,1.78,2.1),.049)
      if(e.wind>.001){
        const amount=1.-clamp(e.wind/e.stats.wind)
        const lens=e.pos.clone().addScaledVector(forward(e.yaw),.75*e.size)
        this.billboard(this.sparks,lens,color.setRGB(5,1.16,.15),e.size*(.4+amount*2.986))
        if(e.kind==='forge'||e.kind==='warden')this.line(lens,e.locked,color.setRGB(1.7,.19,.041),.01+.017*amount)
      }
      if(e.stun>0&&this.rng()<.216&&dt>0)this.emit('sparks',e.pos,0x45e3ff,.43)
    }
    const race=g.story.race
    const all=g.story.gates
    for(const [i,m] of [this.gate,this.gate2].entries()){
      m.visible=Boolean(race&&race.gate+i<all.length)
      if(!race||!m.visible)continue
      const gate=race.gate+i
      m.position.copy(all[gate]);m.lookAt(all[gate+1]??all[gate-1])
    }
    if(dt>0)for(const id of ['crash','drop9']){
      const prop=g.world.byId.get(id)
      if(prop&&dist(prop.pos,p.pos)<80&&this.rng()<.26){
        const roof=prop.pos.clone().add(vec(0,prop.height,0))
        this.emit('smoke',roof,0x252626,.98)
      }
    }
    for(const m of [this.beams,this.smoke,this.rounds,this.circles,this.chips,this.sparks]){
      m.visible=m.count>0
      if(m.count){m.instanceMatrix.needsUpdate=true;m.instanceColor!.needsUpdate=true}
    }
  }
}
const absNum=Math.abs
function smoothFade(f:number){return clamp((f-.69)/.31)}
