import * as T from 'three'
import { createNoise3D } from 'simplex-noise'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { clamp, vec, sq, sin, cos, PI, TAU, random, d2, floor, min, max, abs, type V3 } from '../core/math'
import type { Ecology,Scatter } from '../world/ecology'
import type { Environment } from './env'
import { Kit,C,paint,instance,layers } from './kit'

const rockVert=`
varying vec3 vN,vP;
void main(){
 mat3 im=mat3(instanceMatrix);
 vec3 n=im*(normal/vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])));
 vN=normalize(n);
 vP=(instanceMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
const rockFrag=`
uniform sampler2D tBasalt,tBasaltN;
varying vec3 vN,vP;
void main(){
  vec3 n=normalize(vN);
  vec3 p=vP;
  vec3 v=normalize(cameraPosition-p);
  vec3 w=pow(abs(n),vec3(3.));
  w/=max(.001,w.x+w.y+w.z);
  vec3 q=p*vec3(.19,.24,.19);
  vec3 raw=texture2D(tBasalt,q.zy).rgb*w.x+texture2D(tBasalt,q.xz).rgb*w.y+texture2D(tBasalt,q.xy).rgb*w.z;
  vec3 c=raw*vec3(.61,.727,.84);
  float moss=smoothstep(.49,.89,n.y+(raw.g-.43)*1.51+noise2(p.xz*.425)*.31);
  c=mix(c,raw*vec3(.684,.719,.45),moss);
  float frost=smoothstep(102.,145.,p.y+noise2(p.xz*.37)*21.)*moss;
  c=mix(c,vec3(.815,.88,.934),frost);
  float edge=1.-smoothstep(.53,1.57,p.y);
  float h=p.y-altitude(p.xz);
  float occ=.48+.52*smoothstep(.0,.86,h);
  if(distance(p,cameraPosition)<137.) {
    vec2 a=texture2D(tBasaltN,q.zy).xy-.5,b=texture2D(tBasaltN,q.xz).xy-.5,e=texture2D(tBasaltN,q.xy).xy-.5;
    vec3 bump=vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(e.x,e.y,0.)*w.z;
    n=normalize(n+2.66*bump);
  }
  float wet=max(uWet,edge);
  c=c*c*(1.-.44*wet);
  vec3 spec=specular(n,v,.71-wet*.37,vec3(.035));
  vec3 lit=c*irradiance(p,n,occ)+(spec+c*.67)*uSunlight*cloudShade(p)*sat(dot(n,uSun))*shadow(p,vN);
  gl_FragColor=vec4(haze(lit,p),1.);
}`
const treeVert=`
uniform float uClock,uStorm;
attribute vec3 tone;
varying vec3 vP,vN,vTint;
varying vec2 vUv;
void main(){
 vUv=uv;
 vec3 w=(instanceMatrix*vec4(position,1.)).xyz;
 w.x+=position.y*position.y*.0016*(sin(uClock*2.1+.33*w.x+.17*w.z)+.43*sin(uClock*4.6-w.z))*(1.+uStorm);
 vP=w;
 vN=normalize(mat3(instanceMatrix)*normal);
 vTint=tone;
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
const treeFrag=`
uniform sampler2D tFrond;
uniform float uDepthPass;
varying vec3 vP,vN,vTint;
varying vec2 vUv;
void main(){
 vec4 tex=texture2D(tFrond,vUv);
 if(tex.a<.413)discard;
 if(uDepthPass>.5){gl_FragColor=vec4(1.);return;}
 vec3 n=normalize(vN);
 float shadowing=shadow(vP+n*.059,n);
 float sh=shadowing*cloudShade(vP);
 float forward=sat(dot(uSun,normalize(vP-cameraPosition)));
 float scatter=.27+.54*abs(dot(n,uSun))+.32*forward*forward;
 vec3 c=vTint*tex.r;
 c*=irradiance(vP,n,.7)+uSunlight*sh*scatter;
 c+=vTint*uSunlight*.073*forward;
 gl_FragColor=vec4(haze(c,vP),1.);
}`

function fronds(){
  const cv=document.createElement('canvas')
  cv.width=512;cv.height=512
  const ctx=cv.getContext('2d')!,rng=random(712)
  function sprig(x:number,y:number,length:number,angle:number,order:number){
    const dx=sin(angle),dy=-cos(angle),bx=x+dx*length,by=y+dy*length
    ctx.lineWidth=order===2?6:order===1?3.6:1.3+rng()*2.6
    const c=order===0?146+rng()*101:109
    ctx.strokeStyle='rgb('+c+','+c+','+c+')'
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(bx,by);ctx.stroke()
    if(order===0)return
    const count=order===1?22:29
    for(let j=0;j<count;j++){
      const s=j%2?1:-1,frac=.046+j/count*.94
      sprig(x+dx*length*frac,y+dy*length*frac,(order===2?195:31)*(1.-frac*.74)*(.62+rng()*.68),angle+s*(.58+rng()*.64),order-1)
    }
  }
  sprig(256,512,487,-.026,2)
  sprig(257,465,348,.295,2)
  sprig(255,427,253,-.412,2)
  const tex=new T.CanvasTexture(cv)
  tex.anisotropy=2
  return tex
}
function tree(coral:boolean,mat:T.Material,twig:T.Material){
  const wood=new Kit(),rng=random(coral?7508:877)
  const bark=paint(coral?0x542925:0x392d2a,.88,.02)
  const vertices:number[]=[],normals:number[]=[],color:number[]=[],coords:number[]=[],idx:number[]=[]
  wood.beam(vec(0,-.89,0),vec(0,coral?4.71:8.24,0),.314,bark,8,.065)
  for(let j=0;j<6;j++)wood.beam(vec(0,1.3,0),vec(sin(j)*.93,-.38,cos(j)*.93),.198,bark,5,.114)
  function branch(p:V3,axis:V3,wide:V3,c:T.Color,tone:number){
    const n=wide.clone().cross(axis).normalize()
    n.y=abs(n.y)*.43+.45
    const base=vertices.length/3
    for(let i=0;i<4;i++){
      const u=(i%2)*2-1,v=floor(i/2)
      vertices.push(p.x+axis.x*v+wide.x*u,p.y+axis.y*v+wide.y*u,p.z+axis.z*v+wide.z*u)
      normals.push(n.x,n.y,n.z)
      coords.push(i%2,v)
      const l=tone*(v?.99:.48)
      color.push(c.r*l,c.g*l,c.b*l)
    }
    idx.push(base,base+1,base+2,base+1,base+3,base+2)
  }
  if(coral){
    for(let j=0;j<14;j++){
      const angle=j*2.4
      const width=3.46-.163*j
      const start=vec(0,1.56+j*.143,0),high=vec(sin(angle)*width,3.764+j*.207,cos(angle)*width)
      const mid=start.clone().lerp(high,.67).add(vec(0,.68,0))
      wood.beam(start,mid,.161,bark,5,.089)
      wood.beam(mid,high,.094,bark,5,.047)
      for(let i=0;i<17;i++){
        const a=i*2.4
        const tint=new T.Color(i%3?0xdb3415:0xf77a19)
        const f=1.434+rng()*.966
        branch(high,vec(sin(a)*f,rng()*1.87-.28,cos(a)*f),vec(cos(a)*1.28,rng()*.63,-sin(a)*1.28),tint,.86+.27*rng())
      }
    }
  }else{
    const tint=new T.Color(0x51654d)
    for(let j=0;j<167;j++){
      const h=j/166,a=j*2.4
      const len=(1.7+rng()*1.41)*(1.-h*.82)*(.94+.13*sin(45*h)),p=vec(0,1.61+6.81*h,0)
      const axis=vec(sin(a)*len,(rng()-.71)*1.12+h*h*1.19,cos(a)*len)
      const cross=vec(cos(a)*len*.48,(rng()-.5)*len*.83,-sin(a)*len*.48)
      if(j%9===0)wood.beam(p,p.clone().addScaledVector(axis,.78),.057,bark,4,.025)
      branch(p,axis,cross,tint,(.55+.73*h+rng()*.58))
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setAttribute('tone',new T.Float32BufferAttribute(color,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
  geo.setIndex(idx)
  return [{geo:wood.geo(),mat},{geo,mat:twig}]
}
function boulder(v:number,low:boolean){
  const f=createNoise3D(random(v+8112))
  let geo:T.BufferGeometry
  if(v===2)geo=new T.CylinderGeometry(1.74,2.04,11.31,7,4).translate(0,2.511,0)
  else{
    const ice=new T.IcosahedronGeometry(1,low?1:3)
    ice.deleteAttribute('normal');ice.deleteAttribute('uv')
    geo=mergeVertices(ice)
  }
  const position=geo.getAttribute('position')
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    let n=f(x*1.5,y*1.5,z*1.5)*.14+f(x*4,y*5,z*4)*.06
    const a=1+n
    const warp=(t:number)=>Math.sign(t)*Math.pow(abs(t),.79)
    if(v===2)position.setXYZ(i,x+n+y*.061,y+n*.83,z-n*.61)
    else position.setXYZ(i,warp(x)*a*(v?1.31:1),warp(y)*(v?.55:.855)*a+x*.14,warp(z)*a*(v?.83:.941))
  }
  geo.computeVertexNormals()
  return geo
}
type Inst={mesh:T.InstancedMesh,objects:Scatter[],range:number,near:number,cx:number,cz:number,radius:number}
export class Nature{
  private lists:Inst[]=[]
  private last=vec(1e7,1e7,1e7)
  constructor(scene:T.Scene,eco:Ecology,env:Environment,mat:T.Material){
    env.set('tFrond',fronds());env.set('uDepthPass',0)
    const twig=env.mat(treeVert,treeFrag,{side:T.DoubleSide})
    const leafShadow=env.mat(treeVert,`uniform sampler2D tFrond;varying vec2 vUv;
      void main(){ if(texture2D(tFrond,vUv).a<.413)discard;gl_FragColor=vec4(1.);}`,{side:T.DoubleSide,colorWrite:false})
    leafShadow.allowOverride=false
    const rockMat=env.mat(rockVert,rockFrag)
    const trees=[tree(false,mat,twig),tree(true,mat,twig)]
    const geom=[0,1,2].map(i=>[boulder(i,false),boulder(i,true)])
    const groups=new Map<string,Scatter[]>()
    for(const o of eco.scatter){
      const key=[o.kind,o.kind==='rock'?o.variant:0,floor(o.x/332),floor(o.z/332)].join()
      if(!groups.has(key))groups.set(key,[])
      groups.get(key)!.push(o)
    }
    for(const objects of groups.values()){
      const {kind,variant}=objects[0]
      const cx=objects.reduce((s,i)=>s+i.x,0)/objects.length,cz=objects.reduce((s,i)=>s+i.z,0)/objects.length
      const radius=objects.reduce((r,i)=>max(r,Math.hypot(i.x-cx,i.z-cz)),0)
      const batch=(geo:T.BufferGeometry,m:T.Material,range:number,near:number,shadow:boolean,mirror:boolean)=>{
        const mesh=layers(new T.InstancedMesh(geo,m,objects.length),shadow,mirror)
        mesh.visible=false;mesh.name=kind
        if(m===twig)env.shadowVariants.push({mesh,depth:leafShadow,regular:twig})
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        scene.add(mesh)
        this.lists.push({mesh,objects,range,near,cx,cz,radius})
      }
      if(kind==='pine'||kind==='coral'){
        const models=trees[kind==='pine'?0:1]
        for(const m of models)batch(m.geo,m.mat,443,0,true,true)
      }else if(kind==='column')batch(geom[2][0],rockMat,782,0,true,true)
      else {
        batch(geom[variant][0],rockMat,92,0,true,false)
        batch(geom[variant][1],rockMat,367,92,false,true)
      }
    }
  }
  update(p:V3,detail:number,force=false){
    if(!force&&this.last.distanceToSquared(p)<16)return
    this.last.copy(p)
    for(const g of this.lists){
      const {mesh,objects,range,near,cx,cz,radius}=g
      const r=range*detail
      if(d2(p.x,p.z,cx,cz)>sq(r+radius)){mesh.visible=false;continue}
      let n=0
      for(const o of objects){
        const cap=o.kind==='rock'?min(1,.126+o.size*.47):1
        const d=d2(p.x,p.z,o.x,o.z)
        if(d>sq(r*cap)||d<sq(near*cap*detail))continue
        const sink=o.kind==='rock'?o.size*.126*min(1,d/14400):0
        instance(mesh,n++,o.x,o.y-sink,o.z,o.size,o.size,o.size,o.yaw)
      }
      mesh.visible=n>0;mesh.count=n
      if(n){mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere()}
    }
  }
}
