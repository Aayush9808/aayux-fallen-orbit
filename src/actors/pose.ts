import { vec, type V3 } from '../core/math'
export type Pose = {
  pos: V3, yaw:number, pitch:number, facing:number, velocity:V3, stride:number,
  onGround:boolean, jet:number, aim:number, wield:number, ride:number, recoil:number, crouch:number,
  dash:number, landImpact:number, swim:boolean
}
export const idlePose=(pos:V3):Pose=>({pos,yaw:0,pitch:0,facing:0,velocity:vec(),stride:0,onGround:true,jet:0,aim:0,wield:0,ride:0,recoil:0,crouch:0,dash:0,landImpact:0,swim:false})

