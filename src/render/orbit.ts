import * as T from 'three'
import { Kit,C,place,group,paint,lit } from './kit'
import { cos,sin,random,PI,TAU,vec } from '../core/math'

const R=1760, delta=.052
const outer=paint(0xa4acae,.63,.34)
const dark=paint(0x34414b,.63,.44)
const frame=paint(0x738188,.48,.61)
const hull=paint(0xcfcec2,.62,.41)
const glow=lit(0x77eaff,2.85)
export class Orbit{
  group=new T.Group()
  wreck:T.Mesh[]=[]
  base:number[]=[]
  constructor(scene:T.Scene,mat:T.Material){
    const rng=random(16871)
    scene.add(this.group)
    this.group.position.set(-160,-34,-1014)
    this.group.rotation.y=-.29
    this.group.name='The Meridian'
    const cell=(type:number)=>{
      const k=new Kit()
      // The ring is a truss, clad on both sides with broken ceramic tiles.
      k.box(0,0,0,86,90,96,dark)
      for(let j=0;j<6;j++){
        k.box(0,-42+j*16,0,98,3.1,113,frame)
        if(j%2===1)k.box(0,-42+j*16+5,0,98,1.2,119,outer)
      }
      for(const s of [-1,1]) {
        k.box(s*50,0,0,7,91,138,frame)
        k.box(s*56,0,0,3.5,91,141,hull)
        k.box(s*52,0,0,8,91,8,glow)
        k.box(s*60,0,-21,8,88,40,outer)
        k.box(s*64,0,-34,2,87,12,hull)
        k.box(s*61,0,52,6,91,20,outer)
        k.box(s*44,0,72,8,90,9,outer)
        k.box(s*34,0,64,6,87,6,dark)
        for(let i=0;i<5;i++){
          if(rng()>.22)k.box(s*43,-36+i*18,76,26,16,5,rng()>.5?outer:hull)
        }
        for(let i=0;i<4;i++){
          k.beam(vec(s*46,-45+i*22,69),vec(s*19,-23+i*22,64),2.1,frame,5)
          k.beam(vec(s*20,-45+i*22,69),vec(s*43,-23+i*22,73),1.6,outer,5)
        }
      }
      k.box(0,0,66,32,91,15,dark)
      k.box(1,0,75,4,89,3,glow)
      if(type!==1)k.box(0,12,79,47,49,6,outer)
      for(let i=0;i<54;i++){
        const x=(rng()-.5)*85
        k.box(x,(rng()-.5)*84,78,1.8+rng()*7,3+rng()*14,2+rng()*11,rng()>.5?frame:dark)
      }
      if(type===2){
        k.box(0,-36,0,151,15,166,outer)
        k.box(0,-31,0,158,6,171,hull)
        k.box(68,-13,12,11,58,42,frame)
        k.box(-66,3,0,14,69,38,dark)
        k.box(-75,15,0,5,11,50,glow)
      }
      return k.mesh(mat,false,true)
    }
    const block=[cell(0),cell(1),cell(2)]
    const anchor=.43
    const coords=(a:number)=>vec(R*(cos(anchor)-cos(a)),R*(sin(a)-sin(anchor)),0)
    for(let i=0;i<42;i++){
      const a=anchor+delta*i
      const broken=[4,8,9,12,17,19,20,26,27,28,36,39].includes(i)
      const loc=coords(a)
      if(broken){
        const wreck=new Kit()
        for(let k=0;k<21;k++){
          const length=8+rng()*59,sign=rng()>.5?1:-1
          wreck.box((rng()-.5)*103,sign*(46-length*.5),(rng()-.5)*119,1+rng()*8,length,3+rng()*15,rng()>.54?dark:outer,0,.1*rng(),0,(rng()-.5)*.18)
        }
        const part=wreck.mesh(mat,false,true)
        part.position.copy(loc);part.rotation.z=-a;this.group.add(part)
        continue
      }
      const part=block[i%3===2?2:rng()<.45?1:0].clone()
      this.group.add(part)
      part.position.copy(loc)
      part.rotation.z=-a
      part.rotation.y=i===5?.068:0
    }
    for(let i=0;i<180;i++){
      const a=anchor+delta*(.1+rng()*17)
      const p=coords(a), dx=(rng()-.5)*2
      const size=(.52+rng()**2*16)
      const off=(80+Math.abs(dx)**2.4*193)*Math.sign(dx)
      const d=new Kit()
      d.box(0,0,0,size,size*(1+rng()*2.8),size*(.5+rng()),i%2?dark:outer)
      if(size>9){
        d.box(size*.36,size*.14,0,size*.6,size*3.9,size*.13,dark)
        d.box(size*.38,0,size*.5,size*.9,size*1.9,size*.15,hull)
      }
      const rock=d.mesh(mat,false,true)
      rock.position.set(p.x+off*cos(a),p.y-off*sin(a),p.z+rng()*224-67)
      rock.rotation.set(rng(),rng(),-a+rng()-.5)
      this.group.add(rock)
      this.wreck.push(rock);this.base.push(rock.position.y)
    }
  }
  update(time:number) {
    for(let i=0;i<this.wreck.length;i++){
      this.wreck[i].position.y=this.base[i]+sin(time*.127+i*1.5)*3.4
      this.wreck[i].rotation.y=time*.006+i*.573
    }
  }
}
