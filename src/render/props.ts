import * as T from 'three'
import { type Physics,type Prop, type PropKind } from '../world/physics'
import { sin,cos,PI,TAU,dist,d2,clamp,min,max,abs,sq,vec, type V3 } from '../core/math'
import { C, Kit, place, group, layers, instance } from './kit'
import { structure,dishHead,rotor } from './industry'
import type { Environment } from './env'

type Batch = { x:number,z:number,range:number,items: Prop[],mesh:T.InstancedMesh }
const rangeOf=(kind:PropKind)=>{
  if(['hut','relay','gate','tent','pod','conduit','core','pylon','cargo'].includes(kind))return 465
  if(['obelisk','spire','mast','dish','fan','drill','vessel'].includes(kind))return 1840
  if(['lamp','cell','terminal','sign','cache','shard','echo'].includes(kind))return 163
  return 246
}

export class Props {
  batches:Batch[]=[]
  lamps:Prop[]=[]
  lights=Array.from({length:8},()=>new T.Vector4())
  hues=Array.from({length:8},()=>vec())
  rotors:T.Mesh[]=[]
  dishes:T.Mesh[]=[]
  pickups:{mesh:T.Mesh,p:Prop}[]=[]
  shown=new Set<string>()
  env:Environment
  world:Physics
  connections:{mesh:T.Mesh,p:Prop,q:Prop}[]=[]
  constructor(scene:T.Scene,world:Physics,env:Environment,mat:T.Material){
    this.env=env;this.world=world
    this.lamps=world.props.filter(p=>['lamp','brazier','relay','tether','core','gate','conduit','terminal'].includes(p.kind))
    env.set('uLocalLights',this.lights);env.set('uLightTint',this.hues);env.set('uLightCount',0)
    const groups=new Map<string,Prop[]>()
    for(const p of world.props){
      if(p.kind==='pine'||p.kind==='coral'||p.kind==='rock'||p.kind==='column')continue
      const region=rangeOf(p.kind)>1000?680:352
      const key=[p.kind,p.variant,Math.floor(p.pos.x/region),Math.floor(p.pos.z/region)].join('/')
      if(!groups.has(key))groups.set(key,[])
      groups.get(key)!.push(p)
    }
    const geometries=new Map<string,T.BufferGeometry>()
    const rotorG=rotor().geo()
    const dishG=dishHead().geo()
    for(const items of groups.values()){
      const {kind,variant}=items[0],id=kind+variant
      if(!geometries.has(id))geometries.set(id,structure(kind,variant).geo())
      const range=rangeOf(kind)
      const mesh=layers(new T.InstancedMesh(geometries.get(id)!,mat,items.length),true,range>362)
      const sum=vec()
      mesh.name=kind
      for(let i=0;i<items.length;i++){
        const p=items[i]
        const {x,y,z}=p.pos
        sum.add(p.pos)
        instance(mesh,i,x,y,z,p.size,p.size,p.size,p.yaw)
        mesh.setColorAt(i,white)
        if(kind==='fan'){
          const root=group(scene,x,y,z,p.yaw)
          this.rotors.push(place(root,layers(new T.Mesh(rotorG,mat),true,true),0,57,6.22))
        }else if(kind==='dish'){
          const root=group(scene,x,y,z,p.yaw)
          this.dishes.push(place(root,layers(new T.Mesh(dishG,mat),true,true),0,17.52*p.size,0,0,p.size))
        }
      }
      sum.divideScalar(items.length)
      const rad=items.reduce((r,o)=>max(r,dist(o.pos,sum)),0)
      mesh.computeBoundingSphere()
      scene.add(mesh)
      this.batches.push({x:sum.x,z:sum.z,range,items,mesh})
    }
    // Sagged power and ferry lines break up the silhouette of each outpost.
    const masts=world.props.filter(p=>['mast','lamp','gate','pylon','relay'].includes(p.kind))
    for(const p of masts){
      const near=masts.filter(q=>p!==q&&dist(p.pos,q.pos)<38&&abs(q.pos.y-p.pos.y)<6&&p.pos.x<q.pos.x)
        .sort((a,b)=>dist(a.pos,p.pos)-dist(b.pos,p.pos))[0]
      if(near&&p.kind!=='pylon'&&near.kind!=='pylon'&&dist(p.pos,near.pos)>6){
        const a=p.pos.clone().add(vec(0,p.height*.837,0))
        const b=near.pos.clone().add(vec(0,near.height*.837,0))
        const k=new Kit()
        for(let i=0;i<2;i++){
          const m=a.clone().lerp(b,.51).add(vec(0,-min(1.52,.039*dist(a,b))-.14*i,i*.17))
          k.cable([a,m,b],.028-i*.01,C.black,14)
        }
        const mesh=k.mesh(mat,false)
        scene.add(mesh)
        this.connections.push({mesh,p,q:near})
      }
    }
  }
  update(cam:V3,time:number,done:ReadonlySet<string>,detail:number) {
    const sources=this.lamps.filter(p=>!p.dead&&p.pos.distanceToSquared(cam)<sq(49))
      .sort((a,b)=>a.pos.distanceToSquared(cam)-b.pos.distanceToSquared(cam)).slice(0,this.lights.length)
    this.env.set('uLightCount',sources.length)
    for(let i=0;i<sources.length;i++){
      const p=sources[i],k=p.kind
      const strength=k==='lamp'?22:k==='gate'?17:k==='brazier'?7+sin(time*8.4+i)+.89*sin(time*29.):k==='terminal'?1.74:k==='tether'?3.12:12
      this.lights[i].set(p.pos.x,p.pos.y+p.height*(k==='brazier'?1.6:k==='lamp'?.91:k==='gate'?.55:.69),p.pos.z,strength)
      const col=this.hues[i]
      if(k==='brazier'||k==='core')col.set(1.,.19,.029)
      else if(k==='lamp')col.set(1.,.659,.358)
      else if(k==='conduit')col.set(.67,.16,1.)
      else col.set(.028,.733,1.)
      col.multiplyScalar(clamp((49-cam.distanceTo(p.pos))/15))
    }
    for(const {mesh,range,x,z,items} of this.batches){
      if(items.length===1&&items[0].dead){mesh.visible=false;continue}
      const r=range*(range>500?1:detail)
      if(d2(cam.x,cam.z,x,z)>sq(r+492)){mesh.visible=false;continue}
      let count=0
      for(const p of items){
        if(p.dead||d2(cam.x,cam.z,p.pos.x,p.pos.z)>sq(r))continue
        instance(mesh,count,p.pos.x,p.pos.y,p.pos.z,p.size,p.size,p.size,p.yaw)
        const recent=p.hit>time
        const active=done.has(p.id)||p.kind==='tether'
        mesh.setColorAt(count,recent?hurt:active?cool:white)
        count++
      }
      mesh.visible=count>0
      mesh.count=count
      if(count){
        mesh.instanceMatrix.needsUpdate=true
        mesh.instanceColor!.needsUpdate=true
      }
    }
    for(let i=0;i<this.rotors.length;i++)this.rotors[i].rotation.z=i*.54-time*.348*(done.has('wind-'+i)?1.14:.23)
    for(const m of this.dishes)m.rotation.set(.57,.232*sin(.21*time),.09,'YXZ')
    for(const {mesh,p,q} of this.connections)mesh.visible=!p.dead&&!q.dead&&d2(p.pos.x,p.pos.z,cam.x,cam.z)<85000
  }
}
const white=new T.Color(1,1,1),hurt=new T.Color(4.4,1.81,.88),cool=new T.Color(.42,1.33,1.43)
