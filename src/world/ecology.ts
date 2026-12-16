import { createNoise2D } from 'simplex-noise'
import { SITES, TOWERS } from './atlas'
import { random, sq, d2, clamp, abs, min, max, sin, cos, PI, TAU, dist, type V3 } from '../core/math'
import type { Physics,Prop } from './physics'

export type Scatter={x:number,y:number,z:number,size:number,yaw:number,variant:number,kind:'rock'|'pine'|'coral'|'column'}
export const forestNoise=createNoise2D(random(2913))
const hills=createNoise2D(random(613))
export class Ecology {
  readonly scatter: Scatter[]=[]
  constructor(world:Physics){
    const rng=random(5172),land=world.land
    const empty=(x:number,z:number,r:number)=>!world.near(x,z).some(p=>{
      const test=p.kind==='pine'||p.kind==='coral'?1.24*p.size:p.kind==='rock'?p.size*.47:Math.max(p.hx,p.hz)
      return d2(x,z,p.pos.x,p.pos.z)<sq(r+test)
    })
    const place=(kind:Scatter['kind'],x:number,z:number,size:number,variant:number,solid=true)=>{
      const y=land.height(x,z),yaw=rng()*TAU
      this.scatter.push({x,z,y,yaw,variant,size,kind})
      if(solid){
        const p=world.add(kind,x,z,yaw,size,'natural-'+this.scatter.length,variant,y)
        if(kind==='rock')p.top=p.pos.y+p.size*(variant===1?.61:.87)
      }
    }
    for(let i=0;i<96700;i++){
      const x=1960*(rng()-.5),z=1960*(rng()-.5),y=land.height(x,z)
      if(y<-4||y>178)continue
      const at=land.offset(x,z)
      if(land.path[at]>45)continue
      const slope=land.slope(x,z,2.3)
      const patch=forestNoise(x*.008,z*.008)
      const detail=hills(x*.035,z*.035)
      const cluster=patch*.53+detail*.47
      const kiln=d2(x,z,594,122)<sq(216)
      const red=x<-364||kiln
      if(y>=4&&y<104&&slope>.72 &&cluster>.22 && !kiln && rng()<.71){
        const size=(.44+rng()**1.76*1.152)*(red?1.14:1)
        if(empty(x,z,1.52*size))place(red?'coral':'pine',x,z,size,rng()<.5?0:1)
      }else if(rng()<.49||slope<.53||y<3){
        let size=(.155+rng()**3*1.77)
        const cliff=slope<.54
        if(cliff)size*=1.21+rng()*1.71
        if(!cliff&&y>=0&&rng()<.09)size*=2.45
        if(y<-size*.64)continue
        if(size>.51&&!empty(x,z,size*.58))continue
        place('rock',x,z,size,rng()>.64?1:0,size>.62)
      }
    }
    // Basalt stacks fracture the shoreline at the northern islands.
    for(let i=0;i<140;i++){
      const x=1910*(rng()-.5),z=rng()*1470-929
      const y=land.height(x,z)
      if(y<-14||y>89||land.slope(x,z)>.82)continue
      for(let j=0;j<8;j++){
        const a=rng()*TAU,b=rng()*22,size=.61+rng()*2.81
        const xp=x+b*cos(a),zp=z+b*sin(a)
        if(land.height(xp,zp)<-10||!empty(xp,zp,size*1.6)||land.path[land.offset(xp,zp)]>28)continue
        place('column',xp,zp,size,0)
      }
    }
    for(const [x,z,size] of [
      [-2,671,.99],[-5,660,1.34],[2,664,.73],[20,672,1.12],[24,658,1.45],[27,669,.742],
      [17,649,.822],[-11,659,1.61],[-13,629,1.5],[-8,609,1.11],[13,615,.93],[16,613,.6],
      [-17,560,1.19],[22,542,1.22],[8,531,.96],[-3,511,1.32],[59,463,1.4],[0,454,1.3]]){
      if(empty(x,z,.6))place('pine',x,z,size,0)
    }
    for(const [x,z,size] of [[2.3,673,1.21],[1,674,.67],[.64,674.2,.44],[16.9,676,1.45],[18,676.4,.73],[15.4,667,.71],[20,668,2.4],[-1,658,1.8]]){
      if(empty(x,z,size*.55))place('rock',x,z,size,rng()<.44?1:0)
    }
  }
}
