import * as T from 'three'
import { vec, clamp, random, sin, cos, TAU, d2, sq, floor, min,max, type V3 } from '../core/math'
import { Environment } from './env'
import { Land } from '../world/land'
import { forestNoise } from '../world/ecology'

const vertex=`
uniform vec3 uAvatar;
uniform float uClock,uStorm;
attribute vec4 base;
attribute vec3 seed;
varying vec3 vP;
varying vec3 vTint;
varying float vLum,vFlower;
void main() {
 vec3 anchor=base.xyz;
 float dist=length(cameraPosition-anchor);
 float d=smoothstep(.81,2.01,dist)*(1.-smoothstep(32.,57.,dist));
 float phase=uClock*(1.7+uStorm)+anchor.x*.52+anchor.z*.47;
 float gust=sin(phase)*.17+.27+sin(phase*2.31+seed.x*42.)*.104;
 vec2 dir=anchor.xz-uAvatar.xz;
 float push=1.-smoothstep(.23,1.02,length(dir)+abs(anchor.y-uAvatar.y)*.6);
 float ht=base.w*d;
 float bend=position.y*position.y;
 vec2 motion=vec2(gust,.041*sin(phase+seed.z))*bend*ht*(.86+uStorm);
 motion+=dir*push*bend;
 vec2 rot=vec2(cos(seed.x),sin(seed.x));
 vec2 offset=mat2(rot.x,rot.y,-rot.y,rot.x)*position.xz;
 offset*=ht*(1.+min(.75,dist*.019));
 vP=anchor+vec3(offset.x+motion.x,position.y*ht*(1.-push*.68)-.065,offset.y+motion.y);
 vec3 dry=vec3(.356,.236,.063);
 vec3 green=vec3(.064,.111,.032);
 vec3 leaf=mix(green,dry,seed.y);
 if(anchor.x< -360.)leaf*=vec3(1.89,.48,.48);
 if(anchor.y>79.)leaf*=vec3(.88,.93,1.18);
 vFlower=step(.94,seed.z)*step(.9,position.y);
 vTint=leaf*(.62+seed.z*.59);
 vLum=.25+.85*position.y;
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
const fragment=`
varying vec3 vP,vTint;
varying float vLum,vFlower;
void main(){
 vec3 c=mix(vTint,vec3(1.16,.179,.035),smoothstep(.41,.63,vFlower));
 float sh=shadow(vP,vec3(0.,1.,0.));
 float sun=sat(dot(normalize(vP-cameraPosition),uSun));
 vec3 light=uAmbient*.68+uSunlight*sh*cloudShade(vP)*(.23+.31*pow(sun,4.));
 gl_FragColor=vec4(haze(c*vLum*light,vP),1.);
}`
type Patch={x:number,z:number,data:Float32Array,count:number,used:number}
const size=12,limit=63000
export class Grass{
  cells=new Map<number,Patch>()
  batch:T.Mesh
  geom=new T.InstancedBufferGeometry()
  base=new T.InstancedBufferAttribute(new Float32Array(limit*4),4).setUsage(T.DynamicDrawUsage)
  seed=new T.InstancedBufferAttribute(new Float32Array(limit*3),3).setUsage(T.DynamicDrawUsage)
  xc=Infinity;zc=Infinity;gen=0;quality=1
  constructor(scene:T.Scene,env:Environment,public land:Land){
    const verts:number[]=[],idx:number[]=[]
    const rng=random(783)
    for(let i=0;i<6;i++){
      const a=i*2.399,s=sin(a),c=cos(a),r=.031+rng()*.38
      const k=verts.length/3
      const h=i===0?1:.55+rng()*.44
      const w=.042+rng()*.035
      verts.push(s*r-c*w,0,c*r+s*w,s*r+c*w,0,c*r-s*w,
        s*(r+.08)-c*w*.57,h*.56,c*(r+.08)+s*w*.57,
        s*(r+.08)+c*w*.57,h*.56,c*(r+.08)-s*w*.57,
        s*(r+.27),h,c*(r+.27))
      idx.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4)
    }
    this.geom.setAttribute('position',new T.Float32BufferAttribute(verts,3));this.geom.setIndex(idx)
    this.geom.setAttribute('base',this.base);this.geom.setAttribute('seed',this.seed)
    this.geom.instanceCount=0
    this.batch=new T.Mesh(this.geom,env.mat(vertex,fragment,{side:T.DoubleSide}))
    this.batch.frustumCulled=false
    this.batch.name='Windgrass'
    scene.add(this.batch)
  }
  fill(a:number,b:number,key:number){
    const land=this.land,rng=random(key+920739),data:number[]=[]
    for(let i=0;i<1360;i++){
      const x=(a+rng())*size,z=(b+rng())*size
      const y=land.height(x,z)
      if(y<1.92||y>116)continue
      const index=land.offset(x,z)
      const path=land.path[index]/255,dry=land.cover[index]/255
      const fi=forestNoise(x*.29,z*.29)*.45+forestNoise(x*.078,z*.078)*.55
      if(path>.09&&rng()<(path+.12)*1.14||fi<-.47||land.slope(x,z)<.721)continue
      if(d2(x,z,594,123)<40000&&rng()<.74)continue
      const ht=(.227+rng()*.41+fi*.303)*(1.-path*.76)
      data.push(x,y,z,ht,rng()*TAU,clamp(dry*.85+.31*fi+.04),rng())
    }
    return {x:a,z:b,data:new Float32Array(data),count:data.length/7,used:this.gen}
  }
  update(p:V3,quality:number){
    const x=floor(p.x/size),z=floor(p.z/size)
    if(this.xc===x&&this.zc===z&&this.quality===quality)return
    this.gen++;this.xc=x;this.zc=z;this.quality=quality
    const countMax=limit*min(1,quality)
    let count=0
    const radius=quality<.7?3:5
    for(let ring=0;ring<=radius;ring++)for(let i=x-ring;i<=x+ring;i++)for(let j=z-ring;j<=z+ring;j++){
      if(max(Math.abs(i-x),Math.abs(j-z))!==ring||d2(i,j,x,z)>sq(radius+.55))continue
      const key=i+257*j
      let patch=this.cells.get(key)
      if(!patch){patch=this.fill(i,j,key);this.cells.set(key,patch)}
      patch.used=this.gen
      const data=patch.data
      const density=(ring<=2?1:ring===3?.64:ring===4?.42:.27)*min(1,quality)
      for(let k=0;k<patch.count*density&&count<countMax;k++){
        const off=k*7
        this.base.setXYZW(count,data[off],data[off+1],data[off+2],data[off+3])
        this.seed.setXYZ(count,data[off+4],data[off+5],data[off+6])
        count++
      }
    }
    for(const [key,patch] of this.cells)if(patch.used<this.gen-4)this.cells.delete(key)
    this.geom.instanceCount=count
    this.base.clearUpdateRanges();this.seed.clearUpdateRanges()
    this.base.addUpdateRange(0,count*4);this.seed.addUpdateRange(0,count*3)
    this.base.needsUpdate=this.seed.needsUpdate=true
  }
}
