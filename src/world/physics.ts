import { vec, type V3, clamp, min,max,abs, cos,sin, floor, sqrt, sq } from '../core/math'
import { Land } from './land'

export type PropKind='rock'|'pine'|'coral'|'column'|'hut'|'pod'|'cargo'|'lamp'|'sign'|'wall'|'cell'|'crate'|'shard'|'core'|'conduit'|
  'mast'|'fan'|'dish'|'pylon'|'terminal'|'obelisk'|'vessel'|'tether'|'cache'|'relay'|'gate'|'brazier'|'spire'|'drill'|'tent'|'drone'|'pad'|'echo'
export type Prop = {
  id:string, kind:PropKind, pos:V3, yaw:number, size:number, variant:number,
  hx:number, hz:number, height:number, ground:number, top:number, cylinder:boolean, solid:boolean, maxHp:number, hp:number, dead:boolean, hit:number,
  c:number,s:number,seen:number
}
export type TraceHit={dist:number,prop?:Prop}
export const dimensions: Record<PropKind,[number,number,number,number?,boolean?]>={
  rock:[.8,.82,1,0,true],pine:[.28,.28,6,0,true],coral:[.34,.34,5,0,true],column:[1.7,1.7,8,0,true],
  hut:[4.97,3.86,5.83],pod:[1.51,1.67,4.08,0,true],cargo:[2.58,1.26,2.57,135],lamp:[.12,.12,4.21,40,true],sign:[.1,.1,2.54,30,true],
  wall:[2.04,.365,1.45,74],cell:[.51,.51,1.61,20,true],crate:[.687,.618,1.23,30],shard:[.72,.75,2.09,24,true],
  core:[1.58,1.58,4.53,120,true],conduit:[1.1,1.1,3.25,0,true],
  mast:[1.7,1.7,25,0,true],fan:[2.4,2.4,59,0,true],dish:[5.81,5.81,18,0,true],pylon:[1.34,1.34,13,64,true],
  terminal:[.57,.46,1.64],obelisk:[2.5,2.5,38,0,true],vessel:[7.9,26,11.6],tether:[.7,.65,2.48,0,true],
  cache:[.72,.49,.93],relay:[1.12,1.12,5.84,0,true],gate:[1.34,1.5,9.74],brazier:[.53,.53,.66,0,true],
  spire:[1.2,1.14,14.05,0,true],drill:[4.2,4.2,18,0,true],tent:[3.04,2.72,2.9],drone:[.46,.65,.76],pad:[2.27,2.27,.135,0,true],
  echo:[.34,.34,1.09,0,true]
}
const CELL=24
const bucket=(x:number,z:number)=>x+z*200
const minT=.000001
const closest=vec(),normal=vec()
export class Physics{
  props:Prop[]=[]
  byId=new Map<string,Prop>()
  bins=new Map<number,Prop[]>()
  seq=0
  constructor(public land:Land){}
  add(kind:PropKind,x:number,z:number,yaw=0,size=1,id?:string,variant=0,y?:number){
    const Y=y??this.land.height(x,z)
    const [w,d,h,hp=0,cylinder=false]=dimensions[kind]
    const p:Prop={id:id??'p'+this.props.length,pos:vec(x,Y,z),kind,yaw,size,variant,hx:w*size,hz:d*size,height:h*size,top:Y+h*size,ground:Y-.33*size,
      solid:true,maxHp:hp,hp,dead:false,cylinder,hit:0,c:cos(yaw),s:sin(yaw),seen:-1}
    this.props.push(p)
    this.byId.set(p.id,p)
    // The broad phase also serves close interaction and radial blast queries.
    const r=Math.hypot(w,d)*size+10
    for(let i=floor((x-r)/CELL);i<=floor((x+r)/CELL);i++)
      for(let j=floor((z-r)/CELL);j<=floor((z+r)/CELL);j++){
        const key=bucket(i,j),bin=this.bins.get(key)
        if(bin)bin.push(p);else this.bins.set(key,[p])
      }
    return p
  }
  near(x:number,z:number){return this.bins.get(bucket(floor(x/CELL),floor(z/CELL)))??empty}
  // Resolve a vertical capsule against nearby oriented rectangles and pillars.
  resolve(pos:V3,vel:V3,r:number,h:number,step:number,prevY:number){
    const bin=this.near(pos.x,pos.z)
    let floorY=this.land.height(pos.x,pos.z)
    for(let pass=0;pass<2;pass++)for(const p of bin){
      if(!p.solid||p.dead||pos.y+h<p.ground||pos.y>p.top+.22)continue
      const dx=pos.x-p.pos.x,dz=pos.z-p.pos.z
      const u=dx*p.c-dz*p.s,w=dx*p.s+dz*p.c
      let a=u,b=w,radius=r
      if(p.cylinder)radius+=p.hx
      else{a-=clamp(u,-p.hx,p.hx);b-=clamp(w,-p.hz,p.hz)}
      const d2=a*a+b*b
      if(d2>=radius*radius)continue
      if(prevY>=p.top-step||pos.y>p.top-.015){
        floorY=max(floorY,p.top);continue
      }
      let depth:number
      if(d2<minT&&!p.cylinder){
        const ex=p.hx-abs(u),ez=p.hz-abs(w)
        if(ex<ez){a=u>=0?1:-1;b=0}else{a=0;b=w>=0?1:-1}
        depth=radius+min(ex,ez)
      }else{
        const d=sqrt(d2)
        if(d<.00001){a=1;b=0}else{a/=d;b/=d}
        depth=radius-d
      }
      const nx=a*p.c+b*p.s,nz=b*p.c-a*p.s
      pos.x+=nx*depth;pos.z+=nz*depth
      const into=min(0,vel.x*nx+vel.z*nz)
      vel.x-=nx*into;vel.z-=nz*into
    }
    return max(floorY,this.land.height(pos.x,pos.z))
  }
  // Ray queries use the same broad phase and dimensions as character contacts.
  trace(o:V3,d:V3,range:number,margin=0,water=false,ignore?:Prop):TraceHit{
    let limit=this.land.trace(o,d,range,margin,water)
    const seq=++this.seq
    let hit:Prop|undefined
    const sx=d.x>0?1:-1,sz=d.z>0?1:-1
    let bx=floor(o.x/CELL),bz=floor(o.z/CELL)
    const stepX=d.x===0?Infinity:abs(CELL/d.x),stepZ=d.z===0?Infinity:abs(CELL/d.z)
    let dx=d.x===0?Infinity:((bx+(sx>0?1:0))*CELL-o.x)/d.x
    let dz=d.z===0?Infinity:((bz+(sz>0?1:0))*CELL-o.z)/d.z
    let time=0
    while(time<=limit){
      const bin=this.bins.get(bucket(bx,bz))??empty
      for(const p of bin){
        if(p.seen===seq||p.dead||p===ignore||!p.solid)continue
        p.seen=seq
        const ox=o.x-p.pos.x,oz=o.z-p.pos.z
        const x=ox*p.c-oz*p.s,z=ox*p.s+oz*p.c
        const vx=d.x*p.c-d.z*p.s,vz=d.x*p.s+d.z*p.c
        const rx=p.hx+margin,rz=p.hz+margin
        const invY=1/(d.y||1e-9)
        const t0=(p.ground-margin-o.y)*invY,t1=(p.top+margin-o.y)*invY
        let start=max(0,min(t0,t1)),end=min(limit,max(t0,t1))
        if(end<start)continue
        if(p.cylinder){
          const a=vx*vx+vz*vz,b=x*vx+z*vz,c=x*x+z*z-rx*rx
          if(a<1e-10){if(c>0)continue}
          else{
            const det=b*b-a*c
            if(det<0)continue
            const root=sqrt(det)
            start=max(start,(-b-root)/a);end=min(end,(-b+root)/a)
          }
        }else{
          const tx=(-rx-x)/(vx||1e-9),tx1=(rx-x)/(vx||1e-9)
          const tz=(-rz-z)/(vz||1e-9),tz1=(rz-z)/(vz||1e-9)
          start=max(start,min(tx,tx1),min(tz,tz1))
          end=min(end,max(tx,tx1),max(tz,tz1))
        }
        if(end>=start && start<limit){hit=p;limit=start}
      }
      if(dx<dz){bx+=sx;time=dx;dx+=stepX}else{bz+=sz;time=dz;dz+=stepZ}
    }
    return {dist:limit,prop:hit}
  }
  clear(a:V3,b:V3,margin=0,ignore?:Prop){
    const ab=closest.subVectors(b,a),len=ab.length()
    return len<.01||this.trace(a,ab.multiplyScalar(1/len),len,margin,false,ignore).dist>=len-.1
  }
  restore(broken:string[]){
    const dead=new Set(broken)
    for(const p of this.props){
      p.dead=dead.has(p.id);p.hp=p.dead?0:p.maxHp;p.hit=0
    }
  }
}
const empty:Prop[]=[]
export function sphereCast(origin:V3,dir:V3,center:V3,radius:number){
  const d=normal.subVectors(center,origin)
  const b=d.dot(dir),v=d.lengthSq()-radius*radius
  const det=b*b-v
  if(det<0||b<0&&v>0)return Infinity
  return max(0,b-sqrt(det))
}
