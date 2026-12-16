import * as T from 'three'
import { clamp, cos, sin, PI, TAU, abs, min, max, sqrt, mix, vec, forward, right, turn, damp, type V3 } from '../core/math'
import { C, group, Kit, layers, paint, place } from '../render/kit'
import { caster, pressureSuit, type SuitMeshes } from './suit'
import type { Land } from '../world/land'

import type { Pose } from './pose'
export { idlePose } from './pose'

const down=vec(0,-1,0)
const mid=vec(),delta=vec(),bend=vec(),hip=vec(),ankle=vec(),wrist=vec(),shoulder=vec(),along=vec()
const pole=vec(),diff=vec()
const inv=new T.Quaternion(),swingQ=new T.Quaternion()
function twoBone(a:V3,b:V3,dir:V3,len1:number,len2:number,one:T.Mesh,two:T.Mesh){
  delta.subVectors(b,a)
  const d=clamp(delta.length(),Math.abs(len1-len2)+.001,len1+len2-.0002)
  delta.normalize()
  const first=(len1*len1-len2*len2+d*d)/(2*d)
  const lift=sqrt(max(0,len1*len1-first*first))
  bend.copy(dir).addScaledVector(delta,-delta.dot(dir)).normalize()
  mid.copy(a).addScaledVector(delta,first).addScaledVector(bend,lift)
  b.copy(a).addScaledVector(delta,d)
  one.position.copy(a)
  one.quaternion.setFromUnitVectors(down,diff.subVectors(mid,a).normalize())
  two.position.copy(mid)
  two.quaternion.setFromUnitVectors(down,diff.subVectors(b,mid).normalize())
}
function makeScarf(mat:T.Material){
  const g=new T.BufferGeometry()
  const N=20
  const xyz=new Float32Array((N+1)*3*3)
  const tone:number[]=[],coat:number[]=[],idx:number[]=[]
  for(let j=0;j<=N;j++)for(let i=0;i<3;i++){
    const shade=i===2?.78:1
    tone.push(.713*shade,.073*shade,.013*shade)
    coat.push(.94,.01,0)
    if(j<N&&i<2){
      const k=j*3+i
      idx.push(k,k+1,k+3,k+3,k+1,k+4,k,k+3,k+1,k+3,k+4,k+1)
    }
  }
  g.setAttribute('position',new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage))
  g.setAttribute('normal',new T.BufferAttribute(xyz.slice(),3).setUsage(T.DynamicDrawUsage))
  g.setAttribute('tone',new T.Float32BufferAttribute(tone,3))
  g.setAttribute('coat',new T.Float32BufferAttribute(coat,3))
  g.setIndex(idx)
  const mesh=layers(new T.Mesh(g,mat))
  mesh.frustumCulled=false
  return mesh
}
export class Pilot {
  readonly root=new T.Group()
  readonly body:T.Mesh
  readonly helmet:T.Mesh
  readonly hips:T.Mesh
  readonly arms:{s:number,upper:T.Mesh,fore:T.Mesh,hand:T.Mesh}[]=[]
  readonly legs:{s:number,thigh:T.Mesh,shin:T.Mesh,boot:T.Mesh}[]=[]
  readonly jets:T.Mesh[]=[]
  readonly scarf:T.Mesh
  readonly emitter?:T.Mesh
  readonly hardpoint=new T.Object3D()
  readonly nozzle=[vec(),vec()]
  readonly muzzle=vec()
  constructor(mat:T.Material,mesh:SuitMeshes=pressureSuit(),crew=false){
    const obj=(g:T.BufferGeometry)=>layers(new T.Mesh(g,mat))
    this.body=obj(mesh.body);this.helmet=obj(mesh.helmet);this.hips=obj(mesh.hips)
    this.scarf=makeScarf(mat)
    this.root.add(this.body,this.hips,this.helmet,this.scarf)
    this.root.name='Pilot'
    for(const s of [-1,1]){
      const leg={s,thigh:obj(mesh.thigh),shin:obj(mesh.shin),boot:obj(mesh.boot)}
      this.root.add(leg.thigh,leg.shin,leg.boot)
      this.legs.push(leg)
      const arm={s,upper:obj(mesh.upper),fore:obj(mesh.fore),hand:obj(mesh.hand)}
      this.root.add(arm.upper,arm.fore,arm.hand)
      this.arms.push(arm)
      if(s===1&&!crew){
        this.emitter=obj(caster())
        arm.fore.add(this.emitter)
        place(arm.fore,this.hardpoint,.078,-.465,0)
      }
      const flare=new Kit().cyl(0,-.32,0,.002,.64,C.cyan,9,0,0,0,.044).mesh(mat,false)
      place(this.body,flare,s*.175,.022,.195)
      this.jets.push(flare)
    }
  }
  update(p:Pose,time:number,land:Land){
    const {pos,yaw,pitch,facing,velocity,jet,ride,aim,crouch,swim}=p
    const walk=p.stride
    const speed=Math.hypot(velocity.x,velocity.z)
    const grounded=p.onGround&&!swim
    const gait=clamp(speed*.45)*Number(grounded)*(1-ride)
    const sprint=clamp((speed-4.1)/6)
    const stride=sin(walk)*gait
    const breath=sin(time*2.53)
    const forwardSpeed=clamp((velocity.x*sin(facing)-velocity.z*cos(facing))/max(.1,speed),-1,1)
    const lateral=clamp((velocity.x*cos(facing)+velocity.z*sin(facing))/max(.1,speed),-1,1)
    const crouched=clamp(crouch*.77+p.landImpact*.8)
    const firing=Math.max(p.wield,aim)
    const dy=.955+.005*breath-(.032+sin(walk+PI/2)**2*.045)*gait-.275*crouched-.141*ride-.089*jet
    this.root.position.copy(pos)
    this.root.rotation.y=-facing
    this.hips.position.set(.027*stride,dy,0)
    this.hips.rotation.set(0,.203*stride*forwardSpeed,-.069*stride)
    const tilt=-.043-(.105+.22*sprint)*gait*forwardSpeed-.33*crouched-.345*ride-.27*jet-.43*p.dash
    this.body.position.copy(this.hips.position)
    this.body.rotation.set(tilt-pitch*firing*.31,.11*stride-.41*firing,-.08*lateral*gait+.018*stride,'YXZ')
    this.helmet.position.set(0,.714,.003).applyQuaternion(this.body.quaternion).add(this.body.position)
    this.helmet.rotation.set(pitch*.64+tilt*.27,clamp(facing-yaw,-.79,.79)+.043*sin(time*.91),-.024*lateral*gait,'YXZ')
    const step=.285+.183*sprint
    for(const {s,thigh,shin,boot} of this.legs){
      hip.set(s*.106,-.002,0).applyQuaternion(this.hips.quaternion).add(this.hips.position)
      const stridePhase=walk+(s===1?0:PI)
      const impact=sin(stridePhase)
      const lift=max(0,cos(stridePhase))*gait*(.166+.115*sprint)
      let x=s*(.141+.03*crouched)+lateral*step*gait*impact
      let z=-forwardSpeed*step*gait*impact+s*.046*(1-gait)
      let y=.111+lift
      let angle=0,roll=0
      if(grounded&&ride<.1){
        const wx=pos.x+x*cos(facing)-z*sin(facing),wz=pos.z+z*cos(facing)+x*sin(facing)
        const ground=land.height(wx,wz)
        const n=land.normal(wx,wz,.2)
        y+=clamp(ground-pos.y,-.16,.19)
        angle=clamp(Math.atan2(n.z*cos(facing)-n.x*sin(facing),n.y),-.48,.48)*(1-clamp(lift*8))
        roll=clamp(-Math.atan2(n.x*cos(facing)+n.z*sin(facing),n.y),-.36,.36)
      }else if(!grounded){
        x=s*.168
        z=s*.164+.13+jet*.14+(swim?.21*sin(walk+s):0)
        y=.278+.091*s+.07*jet+(swim?.1*cos(walk+s):0)
        angle=-.54
      }
      ankle.set(mix(x,s*.238,ride),mix(y,.216,ride),mix(z,-.154,ride))
      twoBone(hip,ankle,pole.set(.18*s,0,-1),.451,.436,thigh,shin)
      boot.position.copy(ankle);boot.rotation.set(angle-lift*.97,-.139*s,roll,'YXZ')
    }
    for(const {s,upper,fore,hand} of this.arms){
      shoulder.set(s*.249,.431,-.004).applyQuaternion(this.body.quaternion).add(this.body.position)
      wrist.set(s*.088,-.579+.058*gait+.147*gait*sprint,-.109+s*stride*(.234+.127*sprint))
      if(swim)wrist.set(s*.289,-.292,cos(walk+s)*.43)
      if(!grounded&&!swim)wrist.set(s*(.343-jet*.14),-.38,-.142+.22*jet)
      wrist.lerp(along.set(s*.012,-.18,-.539),ride)
      if(s===1){
        wrist.lerp(along.set(.045,.065+.52*sin(pitch)+p.recoil*.08,-.6*cos(pitch)+p.recoil*.058),firing)
      }else wrist.lerp(along.set(.36,-.151+sin(pitch)*.31,-.425*cos(pitch)),firing*.93)
      wrist.add(shoulder)
      twoBone(shoulder,wrist,pole.set(s*.49,-.92,mix(1.,.14,firing)),.329,.294,upper,fore)
      // The aiming bracer follows the reticle rather than the elbow twist.
      if(firing>.01&&s===1){
        swingQ.setFromUnitVectors(down,along.set(0,sin(pitch+.024+p.recoil*.17),-cos(pitch+.024+p.recoil*.17)))
        fore.quaternion.slerp(swingQ,firing*.75)
        wrist.copy(down).applyQuaternion(fore.quaternion).multiplyScalar(.297).add(fore.position)
      }
      hand.position.copy(wrist)
      hand.quaternion.copy(fore.quaternion)
    }
    this.jets.forEach((jetMesh,i)=>{
      jetMesh.visible=jet>.05
      jetMesh.scale.y=jet*(.72+.2*sin(34*time+i*.73)+.21*p.dash)
      jetMesh.rotation.x=-tilt-.08
    })
    this.animateCloth(time,clamp(speed/11+jet*.5),facing)
    this.root.updateMatrixWorld()
    this.hardpoint.getWorldPosition(this.muzzle)
    this.jets.forEach((j,i)=>j.getWorldPosition(this.nozzle[i]))
  }
  animateCloth(t:number,wind:number,yaw:number){
    const anchor=shoulder.set(-.113,.56,.082).applyQuaternion(this.body.quaternion).add(this.body.position)
    const g=this.scarf.geometry,xyz=g.getAttribute('position'),ns=g.getAttribute('normal')
    for(let j=0;j<=20;j++){
      const f=j/20,phase=f*7-t*(3.2+wind*6)
      const x=anchor.x-.209*(1-(1-f)**4)+f*(-.176+.109*sin(phase+.45)+cos(yaw)*.105)
      const y=anchor.y+f*(-.19+.133*wind+.064*cos(phase-.85))+.011*sin(phase*1.5)*f
      const z=anchor.z+(.411+.235*wind)*f+.097*sin(f*PI)+f*.04*sin(phase*.69)
      for(let i=0;i<3;i++){
        const side=(i-1)*.054*(1-.28*f)
        const angle=.46+.36*sin(phase)
        const extra=i===1&&j===20?-.094:0
        xyz.setXYZ(j*3+i,x+side*cos(angle),y+side*sin(angle)+(i===1?.01:0),z+extra+side*.41)
        ns.setXYZ(j*3+i,-.36+.11*i,.87+.1*i,.23+.26*sin(phase))
      }
    }
    xyz.needsUpdate=true;ns.needsUpdate=true
  }
}
