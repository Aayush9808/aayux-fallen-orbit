import * as T from 'three'
import { Pilot } from '../actors/pilot'
import { pressureSuit,suits } from '../actors/suit'
import { Skimmer, Hunters } from '../actors/machines'
import { Environment } from './env'
import { Pipeline } from './pipeline'
import { Orbit } from './orbit'
import { Grass } from './grass'
import {Gliders} from './gliders'
import { Nature } from './nature'
import { Props } from './props'
import { Effects } from './effects'
import { material,Kit,C,place,group } from './kit'
import { vec,PI,DEG,cos,sin,clamp,dist,d2,smooth,sq,min,max,mix,forward,right,type V3 } from '../core/math'
import type { Settings } from './settings'
import { Land } from '../world/land'
import { Physics } from '../world/physics'
import { Ecology } from '../world/ecology'
import { populate } from '../world/settlements'
import type { Game } from '../game/game'
import type { Signal } from '../game/profile'
import type { SuitMeshes } from '../actors/suit'
import { caster } from '../actors/suit'

export type Lens={pos:V3,dir:V3,roll:number,fov:number,yaw:number,pitch:number,omitPilot?:boolean}
export const frame=()=>new Promise<void>(r=>requestAnimationFrame(()=>r()))
export class WorldView{
  readonly pipe:Pipeline
  world!:Physics
  pilot!:Pilot
  crewModels:Pilot[]=[]
  suitGeos=new Map<number,SuitMeshes>()
  orbit!:Orbit
  grass!:Grass
  nature!:Nature
  gliders!:Gliders
  props!:Props
  effects!:Effects
  skimmer!:Skimmer
  hunters!:Hunters
  mat!:T.Material
  gauntlet!:T.Group
  constructor(canvas:HTMLCanvasElement,settings:Settings){
    this.pipe=new Pipeline(canvas,settings)
  }
  async init(progress:(v:number)=>void){
    progress(.09);await frame();await frame()
    const land=new Land()
    this.world=new Physics(land)
    const {pipe,world}=this,{scene,env}=pipe
    progress(.27);await frame()
    populate(world)
    const ecology=new Ecology(world)
    await pipe.init(land)
    const mat=this.mat=material(env)
    progress(.44);await frame()
    this.orbit=new Orbit(scene,mat)
    this.props=new Props(scene,world,env,mat)
    this.nature=new Nature(scene,ecology,env,mat)
    this.gliders=new Gliders(scene,env,land)
    this.grass=new Grass(scene,env,land)
    progress(.62);await frame()
    this.pilot=new Pilot(mat);scene.add(this.pilot.root)
    this.skimmer=new Skimmer(scene,mat)
    this.hunters=new Hunters(scene,mat)
    this.effects=new Effects(scene,env,mat)
    this.gauntlet=group(scene)
    const hand=new T.Mesh(caster(),mat)
    hand.rotation.x=PI/2
    this.gauntlet.add(hand)
    const arm=new Kit().cyl(0,0,.117,.083,.59,C.rubber,14,PI/2).box(.048,.017,.064,.142,.154,.339,C.orange,.034)
    this.gauntlet.add(arm.mesh(mat,false))
    progress(.79);await frame()
  }
  setCamera(c:Lens){
    const camera=this.pipe.camera
    camera.position.copy(c.pos)
    camera.rotation.set(c.pitch,-c.yaw,c.roll,'YXZ')
    camera.fov=c.fov
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
  }
  align(g:Game,c:Lens=g.camera){
    this.setCamera(c)
    const {p}=g
    const time=g.clock
    this.pilot.root.visible=!c.omitPilot&&(c!==g.camera||!g.camera.hideBody)
    this.pilot.update(p,time,g.world.land)
    if(p.riding)this.pilot.root.rotation.z=p.bank*.68
    this.gauntlet.visible=c===g.camera&&g.camera.hideBody&&!p.riding
    if(this.gauntlet.visible){
      this.gauntlet.quaternion.copy(this.pipe.camera.quaternion)
      this.gauntlet.position.set(.175-.11*p.aim,-.23+.093*p.aim,-.212+p.recoil*.068)
        .applyQuaternion(this.gauntlet.quaternion).add(c.pos)
      this.gauntlet.rotateX(.071+.054*p.recoil)
      this.gauntlet.rotateY(.135)
    }
    this.skimmer.update(p,time)
    this.hunters.update(g)
    g.story.crew.forEach((n,i)=>{
      let model=this.crewModels[i]
      const visible=n.pose.pos.distanceToSquared(c.pos)<sq(this.pipe.detail*95)
      if(!model&&visible){
        let geo=this.suitGeos.get(n.style)
        if(!geo){geo=pressureSuit(suits[n.style],true);this.suitGeos.set(n.style,geo)}
        model=this.crewModels[i]=new Pilot(this.mat,geo,true)
        model.root.name=n.name
        this.pipe.scene.add(model.root)
      }
      if(!model)return
      model.root.visible=visible
      if(visible)model.update(n.pose,time+n.seed,g.world.land)
    })
  }
  draw(g:Game,c:Lens,dt:number,phase=g.clock){
    const {pipe}=this
    const time=g.clock
    this.align(g,c)
    this.orbit.update(time)
    this.gliders.update(time,c.pos,g.flags)
    this.nature.update(c.pos,pipe.detail)
    this.grass.update(c.pos,pipe.detail)
    this.props.update(c.pos,time,g.flags,pipe.detail)
    this.effects.update(g,this.pilot,dt)
    pipe.params.hit=g.p.hit
    pipe.params.travel=c===g.camera?(g.p.dash*.88+clamp((g.p.speed-29)/29)*.67)*g.settings.sway:0
    pipe.params.focus=g.p.aim
    pipe.draw(time,g.p.pos,phase)
  }
  signal(event:Signal,g:Game){this.effects.event(event,this.pilot,g)}
}
