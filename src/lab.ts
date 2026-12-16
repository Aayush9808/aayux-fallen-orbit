import {Gliders} from './render/gliders'
import {Nature} from './render/nature'
import {Grass} from './render/grass'
import {Ecology} from './world/ecology'
import {Physics} from './world/physics'
import {populate} from './world/settlements'
import {Props} from './render/props'
import {Pilot,idlePose} from './actors/pilot'
import {material} from './render/kit'
import {Orbit} from './render/orbit'
import {Land} from './world/land'
import {Pipeline} from './render/pipeline'
import {defaults} from './render/settings'
import {vec} from './core/math'
async function lab(){
  const pipe=new Pipeline(document.querySelector('canvas')!,{...defaults,quality:'high'})
  const land=new Land()
  await pipe.init(land)
  const mat=material(pipe.env)
  const orbit=new Orbit(pipe.scene,mat)
  const world=new Physics(land)
  populate(world)
  const eco=new Ecology(world)
  const nature=new Nature(pipe.scene,eco,pipe.env,mat)
  const gliders=new Gliders(pipe.scene,pipe.env,land)
  const grass=new Grass(pipe.scene,pipe.env,land)
  const props=new Props(pipe.scene,world,pipe.env,mat)
  const pilot=new Pilot(mat);pipe.scene.add(pilot.root)
  const pose=idlePose(land.at(8,680))
  const view=(x=8,y=71,z=685,yaw=0,pitch=-.12,time=3,fov=60)=>{
    pipe.camera.position.set(x,y,z)
    pipe.camera.rotation.set(pitch,-yaw,0,'YXZ')
    pipe.camera.fov=fov
    pipe.camera.updateProjectionMatrix()
    nature.update(pipe.camera.position,pipe.detail)
    grass.update(pipe.camera.position,pipe.detail)
    props.update(pipe.camera.position,time,new Set(),1)
    pilot.update(pose,time,land)
    orbit.update(time)
    gliders.update(time,pipe.camera.position)
    pipe.draw(time,land.at(x,z-4))
  }
  view()
  Object.assign(window,{view,pipe,land,world,props,eco,grass,nature,pilot,pose,ready:true})
}
lab().catch(e=>{console.error(e);document.body.textContent=String(e)})
