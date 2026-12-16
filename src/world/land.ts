import { createNoise2D } from 'simplex-noise'
import { random, mix, smooth, min,max,abs,sq,clamp,sqrt,d2,vec,floor,type V3 } from '../core/math'
import { ISLANDS, PEAKS, SITES, TOWERS, ROUTES } from './atlas'

export const EXTENT = 1152, BOUNDARY = 1060, GRID=1536, STRIDE=GRID+1, UNIT=2*EXTENT/GRID
const noise = createNoise2D(random(987113))
const pads: number[][] = SITES.map(s=>[s.x,s.z,s.height,s.pad])
pads.push(...TOWERS.map(a=>[...a,12]))
const paths = ROUTES.flatMap(route=>route.slice(1).map(([x,z,y],i)=>{
  const [ax,az,ay]=route[i]
  return {ax,az,ay,dx:x-ax,dz:z-az,dy:y-ay,len2:d2(x,z,ax,az)}
}))
const index = (x:number,z:number) => x+z*STRIDE
const cells = Array.from({length:24*24},(_,i)=>{
  const x=i%24*96-EXTENT+48,z=floor(i/24)*96-EXTENT+48
  return {
    islands: ISLANDS.filter(([a,b,c,d])=>abs(x-a)<c*1.45+112 && abs(z-b)<d*1.45+112),
    peaks: PEAKS.filter(([a,b,c,d])=>abs(x-a)<c+100 && abs(z-b)<d+100),
    pads:pads.filter(([a,b,_,r])=>abs(x-a)<r+100 && abs(z-b)<r+100),
    paths:paths.filter(({ax,az,dx,dz})=>abs(x-ax-dx/2)<abs(dx)/2+82 && abs(z-az-dz/2)<abs(dz)/2+82)
  }
})

export class Land {
  readonly data=new Float32Array(STRIDE*STRIDE)
  readonly path=new Uint8Array(STRIDE*STRIDE)
  readonly cover=new Uint8Array(STRIDE*STRIDE)
  constructor() {
    for(let iz=0;iz<=GRID;iz++){
      const z=iz*UNIT-EXTENT
      for(let ix=0;ix<=GRID;ix++){
        const x=ix*UNIT-EXTENT, i=index(ix,iz)
        const cell=cells[min(23,ix>>6)+min(23,iz>>6)*24]
        if(!cell.islands.length){this.data[i]=-25;continue}
        const f=noise(x*.004,z*.004), g=noise(x*.013,z*.013), h=noise(x*.04,z*.04)
        const sx=noise(z*.006,5-x*.006),sz=noise(z*.019,x*.019)
        const px=x+17*f+9*g+3.7*h
        const pz=z+16*sx+7*sz+3*noise(z*.05,x*.05)
        let y=-25
        for(const [cx,cz,rx,rz,height] of cell.islands) {
          const d=sq((px-cx)/rx)+sq((pz-cz)/rz)
          if(d<2.4){
            const radial=1-sqrt(d)
            // Stepped volcanic shelves give smaller islands a windward cliff.
            const flank=rx<110&&rz<140?radial+.213*smooth(.04,.43,radial)-.377*smooth(.41,1.,radial):radial
            y=max(y,flank*(height+18)-4)
          }
        }
        if(y<=-24.9){this.data[i]=-25;continue}
        const m=noise(x*.096,z*.096), r=noise(x*.243,z*.243)
        const variation=11*f+6.6*g+2.06*h+.71*m+.21*r
        const ux=x+11*f+5.2*g+1.63*h,uz=z+12*sx+4.1*sz
        let peak=0
        for(const [cx,cz,rx,rz,height] of cell.peaks){
          const d=sq((ux-cx)/rx)+sq((uz-cz)/rz)
          if(d<1.24){
            const mass=1.-sqrt(.012+d*.808)
            peak=max(peak,height*Math.pow(max(0,mass),1.21))
          }
        }
        // Ridge erosion is measured in metres, never as a fraction of summit
        // height. This keeps high ridges from producing isolated needle peaks.
        const crags=1.-abs(noise(.019*ux,.011*uz))*.93-.25*abs(h)
        y+=variation*smooth(-24,8,y)+peak*(.84+.27*crags)
        const ridges=smooth(2,36,peak)*smooth(0,27,y)
        y+=ridges*(12*(crags-.59)+1.72*m+.62*r+.82*Math.sin(y*.59+.41*g))
        let path=0,best=32*32,grade=0
        for(const segment of cell.paths){
          const {ax,az,dx,dz,len2,ay,dy}=segment
          const t=clamp(((x-ax)*dx+(z-az)*dz)/len2)
          const d=d2(x,z,ax+t*dx,az+t*dz)
          if(d<best){best=d;grade=ay+dy*t}
        }
        if(best<1024){
          const dst=sqrt(best)
          y=mix(y,grade+.17*h+.07*m+.039*r,smooth(31,4,dst))
          path=smooth(3.5,1.45,dst+h*.68+m*.43+r*.31)
        }
        for(const [cx,cz,top,radius] of cell.pads){
          const d=d2(x,z,cx,cz)
          if(d>sq(radius+44))continue
          const a=sqrt(d)
          const wide=radius>20?44:radius===12?34:24
          const w=smooth(radius+wide,radius,a)
          y=mix(y,top+.05*m+.04*r+.18*h*clamp((a-6)/15),w)
          path=max(path,smooth(radius+2,radius*.54,a+g*2+h*1.5+m)*.83)
        }
        this.data[i]=max(-25,y)
        this.path[i]=path*255
        this.cover[i]=clamp(.54+.26*g-.36*h-.13*m-.08*r+.18*f)*255
      }
    }
    // Talus relaxation on bare slopes. Preserve trails and graded pads.
    const next=new Float32Array(this.data.length)
    for(let pass=0;pass<3;pass++){
      const h=this.data
      next.set(h)
      for(let i=STRIDE+1;i<h.length-STRIDE-1;i++){
        if(h[i]<1||this.path[i]>42)continue
        const mean=(h[i-1]+h[i+1]+h[i-STRIDE]+h[i+STRIDE])*.25
        const difference=mean-h[i]
        const talus=.58-.33*smooth(56,141,h[i])
        if(abs(difference)>talus)next[i]+=Math.sign(difference)*(abs(difference)-talus)*.81
      }
      h.set(next)
    }
  }

  // Match the exact diagonal split used by the nearby triangle mesh.
  height(x:number,z:number) {
    const u=clamp((x+EXTENT)/UNIT,0,GRID-.00001), v=clamp((z+EXTENT)/UNIT,0,GRID-.00001)
    const a=u|0,b=v|0,i=index(a,b),fx=u-a,fz=v-b,h=this.data
    return fx+fz<=1 ? h[i]+fx*(h[i+1]-h[i])+fz*(h[i+STRIDE]-h[i])
      : h[i+STRIDE+1]+(1-fx)*(h[i+STRIDE]-h[i+STRIDE+1])+(1-fz)*(h[i+1]-h[i+STRIDE+1])
  }
  at(x:number,z:number,lift=0){return vec(x,max(0,this.height(x,z))+lift,z)}
  offset(x:number,z:number){return index(Math.round((x+EXTENT)/UNIT),Math.round((z+EXTENT)/UNIT))}
  normal(x:number,z:number,r=1){return vec(this.height(x-r,z)-this.height(x+r,z),2*r,this.height(x,z-r)-this.height(x,z+r)).normalize()}
  slope(x:number,z:number,r=1.5){
    return 2*r/sqrt(sq(2*r)+sq(this.height(x-r,z)-this.height(x+r,z))+sq(this.height(x,z-r)-this.height(x,z+r)))
  }
  trace(o:V3,d:V3,range:number,margin=0,water=false){
    let t=0
    while(t<range){
      const h=this.height(o.x+d.x*t,o.z+d.z*t)
      const gap=o.y+d.y*t-(water?max(-.12,h):h)-margin
      if(gap<=.0001)return t
      t+=clamp(gap*.42,.12,2.5)
    }
    return range
  }
}
