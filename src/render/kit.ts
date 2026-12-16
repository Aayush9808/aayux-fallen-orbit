import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Environment } from './env'
import { PI, TAU, clamp, vec, cos, sin, max, min, type V3, random } from '../core/math'
import surface from './surface.glsl?raw'

const vert=`
attribute vec3 tone,coat;
varying vec3 vNormalW,vCol,vCoat,vP,vLocal;
void main(){
 vLocal=position;
 vec4 p=vec4(position,1.);
 vec3 n=normal;
 vCol=tone;
 vCoat=coat;
 #ifdef USE_INSTANCING
  p=instanceMatrix*p;
  mat3 iM=mat3(instanceMatrix);
  n=iM*(n/vec3(dot(iM[0],iM[0]),dot(iM[1],iM[1]),dot(iM[2],iM[2])));
  #ifdef USE_INSTANCING_COLOR
   vCol*=instanceColor;
  #endif
 #endif
 vNormalW=vec3(vec4(normalMatrix*n,0.)*viewMatrix);
 vec4 w=modelMatrix*p;
 vP=w.xyz;
 gl_Position=projectionMatrix*viewMatrix*w;
}`
export function material(env:Environment) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const ctx=canvas.getContext('2d')!,rng=random(72)
  ctx.fillStyle='#007600'
  ctx.fillRect(0,0,1024,1024)
  for(let i=0;i<35000;i++){
    const y=rng()*1024,x=rng()*1024,size=rng()**8*38+.3
    ctx.fillStyle='rgba(0,'+Math.floor(rng()*255)+',0,.14)'
    ctx.beginPath();ctx.ellipse(x,y,size,size*.43,rng()*PI,0,TAU);ctx.fill()
  }
  for(let i=0;i<14600;i++){
    const q=rng(),y=rng()*1024,x=rng()*1024
    ctx.strokeStyle='rgba(255,96,0,'+(rng()*.83+.17)+')'
    ctx.lineWidth=rng()**3*1.53+.23
    ctx.beginPath();ctx.moveTo(x,y)
    ctx.lineTo(x+(rng()-.5)*(1+q**12*54),y+(rng()-.5)*(2+q**10*42))
    ctx.stroke()
  }
  const t=new T.CanvasTexture(canvas)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=2
  env.set('tWear',t)
  return env.mat(vert,surface)
}

export type Finish=number | [number,number,number,number?]
export const paint=(color:number,rough=.52,metal=.23,light=0):Finish=>[color,rough,metal,light]
export const lit=(color:number,intensity=2):Finish=>[color,.36,.14,intensity]
export const C={
  chalk:paint(0xe2dbca,.43,.38),ivory:paint(0xbabcb4,.44,.51),panel:paint(0x879197,.49,.55),
  red:paint(0xb43116,.44,.39),orange:paint(0xe65a1c,.43,.32),gold:paint(0xfca730,.38,.37),
  dark:paint(0x18222c,.44,.62),iron:paint(0x505c64,.39,.72),edge:paint(0xa6a9a2,.32,.82),black:paint(0x0c1116,.65,.14),
  rubber:paint(0x141a1f,.86,.05),cloth:paint(0x26303a,.92,.02),visor:paint(0x1c3744,.153,.89),
  cyan:lit(0x5ef7ff,4.7),blue:lit(0x279ff7,3.2),warn:lit(0xff5318,3.7),white:lit(0xffe8c1,2.1),
  teal:paint(0x206875,.44,.43),ember:lit(0xff2106,4),amber:lit(0xffa51a,3.16),purple:lit(0xc045ff,2.9)
}
export function layers<TMesh extends T.Object3D>(obj:TMesh,shadow=true,mirror=false){
  obj.layers.enable(0)
  if(shadow)obj.layers.enable(1)
  if(mirror)obj.layers.enable(2)
  return obj
}
const cache=new Map<string,T.BufferGeometry>()
function shape(key:string,make:()=>T.BufferGeometry){
  let geom=cache.get(key)
  if(!geom) {geom=make();cache.set(key,geom)}
  return geom
}
const boxGeometry=new T.BoxGeometry(1,1,1)
const mat=new T.Matrix4(),Nmat=new T.Matrix3(),temp=vec(),rot=new T.Euler(),quaternion=new T.Quaternion(),p0=vec(),scale=vec(),axis=vec(0,1,0)
const col=new T.Color()
// A construction kit bakes the surface properties and transforms into indexed
// batches. Each independently moving part costs one draw, regardless of trim.
export class Kit {
  pos:number[]=[];norm:number[]=[];indices:number[]=[];tones:number[]=[];coats:number[]=[]
  add(geometry:T.BufferGeometry,x:number,y:number,z:number,w:number,h:number,d:number,coat:Finish,rx=0,ry=0,rz=0,q?:T.Quaternion){
    mat.compose(p0.set(x,y,z),q??quaternion.setFromEuler(rot.set(rx,ry,rz,'YXZ')),scale.set(w,h,d))
    Nmat.getNormalMatrix(mat)
    const v=geometry.getAttribute('position'),n=geometry.getAttribute('normal')
    const id=this.pos.length/3
    const [t,r,m,l=0]=typeof coat==='number'?[coat,.58,.12]:coat
    col.setHex(t)
    for(let i=0;i<v.count;i++){
      temp.fromBufferAttribute(v,i).applyMatrix4(mat)
      this.pos.push(temp.x,temp.y,temp.z)
      temp.fromBufferAttribute(n,i).applyMatrix3(Nmat).normalize()
      this.norm.push(temp.x,temp.y,temp.z)
      this.tones.push(col.r,col.g,col.b)
      this.coats.push(r,m,l)
    }
    if(geometry.index){
      const ind=geometry.index.array
      for(let i=0;i<ind.length;i++)this.indices.push(id+ind[i])
    }else for(let i=0;i<v.count;i++)this.indices.push(id+i)
    return this
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,c:Finish,b=0,rx=0,ry=0,rz=0) {
    if(!b)return this.add(boxGeometry,x,y,z,w,h,d,c,rx,ry,rz)
    const round=min(b,min(w,h,d)*.498)
    const key='b'+[w,h,d,round].join(',')
    // Avoid retaining procedurally unique architectural bevels.
    const geo=cache.get(key)??new RoundedBoxGeometry(w,h,d,1,round)
    if(cache.size<460)cache.set(key,geo)
    return this.add(geo,x,y,z,1,1,1,c,rx,ry,rz)
  }
  ball(x:number,y:number,z:number,rx:number,ry:number,rz:number,c:Finish,q=12,a=0,b=0,e=0){
    const geo=shape('sphere'+q,()=>new T.SphereGeometry(1,q,max(5,q*.67|0)))
    return this.add(geo,x,y,z,rx,ry,rz,c,a,b,e)
  }
  cyl(x:number,y:number,z:number,r:number,h:number,c:Finish,seg=12,rx=0,ry=0,rz=0,r2=r){
    const ratio=r2/r
    const geo=shape('cyl'+seg+','+ratio,()=>new T.CylinderGeometry(ratio,1,1,seg))
    return this.add(geo,x,y,z,r,h,r,c,rx,ry,rz)
  }
  ring(x:number,y:number,z:number,r:number,t:number,c:Finish,rx=0,ry=0,rz=0,q=28){
    const geo=shape('tor'+q+','+(t/r),()=>new T.TorusGeometry(1,t/r,6,q))
    return this.add(geo,x,y,z,r,r,r,c,rx,ry,rz)
  }
  beam(a:V3,b:V3,r:number,c:Finish,sides=7,r2=r){
    const dir=temp.subVectors(b,a),len=dir.length()
    if(len<.00001)return this
    quaternion.setFromUnitVectors(axis,dir.normalize())
    const geo=shape('cyl'+sides+','+(r2/r),()=>new T.CylinderGeometry(r2/r,1,1,sides))
    return this.add(geo,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,r,len,r,c,0,0,0,quaternion)
  }
  cable(points:V3[],radius:number,c:Finish,steps=12){
    return this.add(new T.TubeGeometry(new T.CatmullRomCurve3(points),steps,radius,6,false),0,0,0,1,1,1,c)
  }
  // Horizontal profiles are [height, halfWidth, halfDepth, zOffset, xOffset].
  shell(x:number,y:number,z:number,profiles:number[][],c:Finish,steps=16,roundness=.69,rx=0,ry=0,rz=0){
    const xyz:number[]=[],idx:number[]=[]
    for(let k=0;k<profiles.length;k++){
      const [dy,r,s,oz=0,ox=0]=profiles[k]
      for(let i=0;i<steps;i++){
        const a=(i+.5)/steps*TAU
        const warp=(a:number)=>Math.sign(a)*Math.pow(Math.abs(a),roundness)
        xyz.push(ox+warp(sin(a))*r,dy,oz+warp(cos(a))*s)
        if(k<profiles.length-1){
          const i1=k*steps+i,i2=k*steps+(i+1)%steps
          idx.push(i1,i2,i1+steps,i2,i2+steps,i1+steps)
        }
      }
    }
    const last=(profiles.length-1)*steps
    for(let i=1;i<steps-1;i++)idx.push(0,i+1,i,last,last+i,last+i+1)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(idx);g.computeVertexNormals()
    return this.add(g,x,y,z,1,1,1,c,rx,ry,rz)
  }
  // Extrude a silhouette drawn in the XY plane along local Z.
  plate(x:number,y:number,z:number,points:number[][],depth:number,c:Finish,bevel=0,rx=0,ry=0,rz=0){
    const path=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
    const g=new T.ExtrudeGeometry(path,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1})
    g.translate(0,0,-depth/2)
    return this.add(g,x,y,z,1,1,1,c,rx,ry,rz)
  }
  geo(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.norm,3))
    g.setAttribute('tone',new T.Float32BufferAttribute(this.tones,3))
    g.setAttribute('coat',new T.Float32BufferAttribute(this.coats,3))
    g.setIndex(this.indices);g.computeBoundingSphere()
    return g
  }
  mesh(material:T.Material,cast=true,mirror=false){
    return layers(new T.Mesh(this.geo(),material),cast,mirror)
  }
}
export function group(parent:T.Object3D,x=0,y=0,z=0,ry=0){
  const g=new T.Group();g.position.set(x,y,z);g.rotation.y=ry;parent.add(g)
  return g
}
export function place<M extends T.Object3D>(parent:T.Object3D,child:M,x=0,y=0,z=0,ry=0,scale=1){
  child.position.set(x,y,z);child.rotation.y=ry;child.scale.setScalar(scale)
  parent.add(child);return child
}
export function instance(mesh:T.InstancedMesh,index:number,x:number,y:number,z:number,sx=1,sy=sx,sz=sx,yaw=0,rx=0,rz=0){
  mat.compose(p0.set(x,y,z),quaternion.setFromEuler(rot.set(rx,yaw,rz,'YXZ')),scale.set(sx,sy,sz))
  mesh.setMatrixAt(index,mat)
}
