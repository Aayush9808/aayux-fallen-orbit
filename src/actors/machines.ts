import * as T from 'three'
import { C,Kit,layers,lit,paint,place,group } from '../render/kit'
import { vec,sin,cos,PI,TAU,sq,min,max,d2,clamp,damp } from '../core/math'
import type { Game } from '../game/game'
import type { Enemy,EnemyKind } from '../game/combat'
import type { Player } from '../game/motion'

const {dark,iron,black,ivory,chalk,orange,red,visor,panel,cyan,edge,gold,teal,warn,amber,white}=C
const half=PI/2
export class Skimmer{
  root=new T.Group()
  blades:T.Mesh[]=[]
  jets:T.Mesh[]=[]
  constructor(scene:T.Scene,mat:T.Material){
    this.root.name='Sparrow'
    scene.add(this.root)
    const k=new Kit()
    // Low sling turbine chassis and ceramic bow.
    k.box(0,.251,-.31,.346,.621,2.069,dark,.144)
    k.box(0,.17,-.181,.431,.363,1.79,panel,.127,-.123)
    k.box(0,.542,.156,.393,.322,.944,iron,.159,.028)
    k.box(0,.686,.17,.431,.164,.92,black,.074)
    k.box(0,.57,-.694,.454,.602,.977,orange,.142,.157)
    k.box(0,.823,-.724,.468,.132,.671,chalk,.051,.097)
    k.box(0,.945,-.56,.442,.198,.251,visor,.067,-.381)
    k.box(0,.952,-.414,.276,.042,.033,cyan,.011,-.398)
    k.beam(vec(-.416,.972,-.405),vec(.416,.972,-.405),.042,iron,10)
    k.box(0,.559,.822,.578,.284,.474,orange,.075,-.11)
    k.box(0,.558,1.067,.409,.134,.09,black,.036,-.11)
    k.box(0,.572,1.116,.297,.031,.05,warn,.013,-.11)
    for(const s of [-1,1]){
      k.box(.266*s,.103,-.157,.207,.073,.888,iron,.023)
      k.box(.249*s,.106,-.12,.219,.052,.513,black,.022)
      k.beam(vec(s*.266,.988,-.364),vec(s*.473,.988,-.297),.05,black,12)
      k.box(.219*s,.627,-1.09,.266,.362,.93,ivory,.103,.26,-s*.107)
      k.box(.229*s,.561,-1.469,.211,.224,.36,orange,.079,.31,-s*.081)
      k.box(.227*s,.637,-1.627,.149,.09,.059,white,.017,.291,-s*.149)
      for(const z of [-1.03,.727]){
        k.beam(vec(s*.186,.327,z+.083),vec(s*.748,.229,z),.083,iron)
        k.beam(vec(s*.183,.539,z-.057),vec(s*.73,.208,z),.05,black)
        k.box(s*.623,.293,z,.193,.227,.917,dark,.079,.06)
        k.box(s*.658,.33,z-.18,.202,.184,.51,orange,.072,.127)
        k.box(s*.64,.334,z+.287,.241,.229,.416,ivory,.071)
        k.ring(s*.748,.102,z,.298,.042,dark,half,0,0,18)
        k.ring(s*.748,.085,z,.27,.016,cyan,half,0,0,18)
        const blade=new Kit().cyl(0,0,0,.098,.114,iron)
        for(let i=0;i<3;i++)blade.box(0,0,0,.514,.026,.048,panel,0,0,i*PI/3)
        this.blades.push(place(this.root,blade.mesh(mat,false),s*.748,.106,z))
      }
      k.box(s*.403,.482,.851,.326,.39,1.243,chalk,.136,.074,0,-s*.146)
      k.box(s*.407,.539,.828,.357,.326,.547,orange,.061,.061,0,-s*.146)
      k.box(s*.41,.704,.955,.157,.031,.261,black,.011,.054)
      k.plate(s*.479,.752,1.083,[[-.156,.132],[-.212,.421],[.146,.421],[.316,-.051],[.102,-.194]],.038,dark,.008,.42,half,-.21)
      k.cyl(.411*s,.437,1.494,.167,.27,dark,16,half)
      k.cyl(.411*s,.437,1.622,.151,.069,edge,16,half)
      k.cyl(.411*s,.437,1.667,.122,.032,cyan,16,half)
      const flare=new Kit().cyl(0,0,.457,.122,.913,cyan,9,half,0,0,.003)
      this.jets.push(place(this.root,flare.mesh(mat,false),.411*s,.437,1.68))
    }
    this.root.add(k.mesh(mat))
  }
  update(p:Player,t:number){
    this.root.visible=p.ride>.13
    if(!this.root.visible)return
    this.root.position.copy(p.pos)
    this.root.rotation.set(clamp(p.velocity.y*.017,-.34,.384)+.02*sin(t*4.8),-p.facing,p.bank*.71,'YXZ')
    this.root.scale.setScalar(clamp(p.ride*1.21))
    this.blades.forEach(m=>m.rotation.y=t*42)
    this.jets.forEach((m,i)=>m.scale.z=.06+p.engine*(1.+.21*sin(t*54+i)))
  }
}
const alloys=paint(0x272937,.32,.71)
const armor=paint(0x8f371d,.362,.656)
const darkRed=paint(0x511720,.43,.644)
const stripe=lit(0xff3012,3.45)
const iris=lit(0xffce47,6.26)
function hunter(kind:EnemyKind){
  const k=new Kit(),wing=new Kit()
  const medic=kind==='medic',dart=kind==='dart',boss=kind==='warden',tank=kind==='forge'
  const color=medic?C.purple:boss?amber:stripe
  const shell=medic?teal:boss?ivory:tank?armor:dart?red:panel
  k.ball(0,0,0,.573,.439,.597,alloys,16)
  k.cyl(0,0,-.4,.439,.404,black,16,half)
  k.ring(0,0,-.561,.387,.074,shell,0,0,0,18)
  k.ring(0,0,-.596,.31,.033,color,0,0,0,18)
  k.ball(0,0,-.641,.223,.218,.15,color,12)
  k.ball(0,0,-.737,.142,.137,.074,iris)
  k.box(0,.336,-.231,.752,.185,.584,shell,.087,-.142)
  k.box(0,.45,-.228,.286,.118,.253,alloys,.046)
  k.box(0,.439,-.359,.221,.045,.043,color)
  k.box(0,-.31,.027,.556,.231,.626,iron,.081)
  k.cyl(0,-.498,.086,.168,.188,dark)
  k.cyl(0,-.591,.086,.132,.055,color)
  for(const s of [-1,1]){
    k.box(s*.52,.044,.027,.218,.454,.601,shell,.069,0,s*.19,s*.037)
    k.box(s*.44,.047,-.33,.122,.089,.21,color,.038,0,s*.377)
    k.cyl(s*.657,.046,.071,.18,.266,dark,12,0,0,half)
    k.cyl(s*.759,.056,.063,.109,.111,color,12,0,0,half)
    k.beam(vec(s*.289,.34,.076),vec(s*.55,.704,.176),.029,iron)
    k.ball(s*.546,.708,.176,.043,.047,.043,color,8)
    if(tank||boss){
      k.box(s*.854,-.027,.05,.493,.778,.741,alloys,.115)
      k.box(s*.917,.099,-.231,.487,.754,.329,shell,.084,-.202,s*.191)
      k.box(s*.983,.106,-.417,.067,.441,.051,color,.021,-.18,s*.17)
      k.box(s*.799,-.431,-.169,.413,.277,.607,iron,.076)
      k.ring(s*.817,-.377,-.472,.115,.035,color)
    }
    if(dart){
      k.plate(s*.859,.02,-.208,[[-.222,-.217],[.047,-.317],[.196,.128],[.149,.6],[-.124,.37]],.114,shell,.032,-.611,s*.32,-s*.481)
      k.beam(vec(s*.825,-.013,-.129),vec(s*.74,-.103,-1.457),.157,color,5,.003)
    }
  }
  for(let i=0;i<(boss?8:medic?4:3);i++){
    const a=i*TAU/(boss?8:medic?4:3),r=boss?1.48:.898
    const x=sin(a)*r,y=cos(a)*r
    wing.box(x,y,.268,.426,.631,.591,dark,.08,.21,0,-a)
    wing.box(x*1.128,y*1.128,.307,.46,.469,.673,shell,.081,.226,0,-a)
    wing.box(x*1.207,y*1.207,-.051,.311,.066,.095,color,.017,0,0,-a)
    wing.beam(vec(.41*sin(a),.41*cos(a),.211),vec(x,y,.34),.097,iron,7)
    if(boss){
      wing.plate(0,0,.363,[[-.136,1.58],[.243,1.47],[.473,2.35],[.086,3.006],[-.229,2.578]],.271,shell,.046,.322,0,-a)
      wing.box(x*1.347,y*1.347,.802,.092,1.534,.238,color,.041,.266,0,-a)
    }
  }
  if(boss||medic){
    wing.ring(0,0,.317,boss?1.72:1.073,.063,color)
    wing.ring(0,0,.36,boss?1.834:1.155,.081,alloys)
  }
  if(boss){
    k.ring(0,0,-.029,1.141,.127,alloys)
    k.ring(0,0,-.1,1.046,.051,color)
  }
  return [k.geo(),wing.geo()]
}

export class Hunters {
  models=new Map<EnemyKind,T.BufferGeometry[]>()
  slots=new Map<Enemy,{root:T.Group,wing:T.Mesh,eye:T.Mesh,halo:T.Mesh}>()
  white=new T.MeshBasicMaterial({color:0xffffff})
  amber=new T.MeshBasicMaterial({color:0xff5512})
  aqua=new T.MeshBasicMaterial({color:0x52faff})
  glow=new T.SphereGeometry(.11,12,8)
  ring=new T.TorusGeometry(.37,.026,6,24)
  barrier=new T.Mesh(new T.SphereGeometry(7.03,56,36),new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{clock:{value:0},pulse:{value:0}},
    vertexShader: `varying vec3 coord;varying float rim;
      void main(){
        coord=position;
        vec4 v=modelViewMatrix*vec4(position,1.);
        rim=1.-max(0.,dot(normalMatrix*normal,-normalize(v.xyz)));
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`uniform float clock,pulse;
      varying vec3 coord; varying float rim;
      void main(){
        float striation=sin(coord.y*10.+clock*2.);
        float ring=pow(.5+.5*cos(coord.y*1.2-clock*2.3),14.);
        vec2 uv=vec2(atan(coord.x,coord.z)*5.73,coord.y*.91);
        uv.x+=.5*mod(floor(uv.y),2.);
        vec2 edge=abs(fract(uv)-.5);
        float cell=smoothstep(.478,.499,max(edge.x,edge.y));
        float glow=.062+pow(rim,2.3)*1.24+.13*cell+.079*ring+striation*.027+pulse*(.58+.67*cell);
        gl_FragColor=vec4(vec3(.48,.159,1.1)*glow,1.);
      }`
  }))
  constructor(public scene:T.Scene,public mat:T.Material){
    this.barrier.visible=false;scene.add(this.barrier)
  }
  update(g:Game){
    const time=g.clock
    const boss=g.combat.boss
    this.barrier.visible=Boolean(boss?.anchored)
    if(boss){
      this.barrier.position.copy(boss.pos)
      this.barrier.material.uniforms.clock.value=time
      this.barrier.material.uniforms.pulse.value=max(0,boss.absorbed*5)
    }
    for(const [enemy,model] of this.slots)if(!enemy.alive||!enemy.active||!g.combat.enemies.includes(enemy)){
      this.scene.remove(model.root);this.slots.delete(enemy)
    }
    for(const e of g.combat.enemies){
      if(!e.alive||!e.active)continue
      let slot=this.slots.get(e)
      if(!slot){
        let geom=this.models.get(e.kind)
        if(!geom){geom=hunter(e.kind);this.models.set(e.kind,geom)}
        const root=group(this.scene)
        root.name=e.stats.name
        root.add(layers(new T.Mesh(geom[0],this.mat)))
        const wing=layers(new T.Mesh(geom[1],this.mat))
        root.add(wing)
        const eye=place(root,new T.Mesh(this.glow,this.white),0,0,-.804)
        const halo=place(root,new T.Mesh(this.ring,this.amber),0,0,-.723)
        slot={root,wing,eye,halo}
        this.slots.set(e,slot)
      }
      const charge=e.wind>0?1-clamp(e.wind/e.stats.wind):0
      const {root,wing,eye,halo}=slot
      root.position.copy(e.pos)
      root.scale.setScalar(e.size)
      root.rotation.set(clamp(Math.atan2(g.p.eye.y-e.pos.y,Math.max(1,e.pos.distanceTo(g.p.eye))),-.66,.521)*(e.isAlert?1:0)+sin(time*2.3+e.phase)*.049+e.hurt*1.211,-e.yaw,-e.roll,'YXZ')
      wing.rotation.z=time*(e.kind==='warden'?.356:e.kind==='medic'?1.22:.79)+e.phase
      wing.position.z=.063*sin(time*3.8+e.phase)
      eye.scale.setScalar(.65+charge*2.27+e.hurt*13)
      eye.material=e.stun>0?this.aqua:this.white
      halo.material=e.stun>0?this.aqua:this.amber
      halo.visible=e.wind>0||e.stun>0||e.hurt>0
      halo.scale.setScalar(e.stun>0?2.081+sin(time*11.1)*.3:1.05+(1-charge)*1.86)
    }
  }
}
