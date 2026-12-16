import * as T from 'three'
import {vec, sin, cos, PI, TAU, clamp, damp, max, min, random, type V3} from '../core/math'
import type {Land} from '../world/land'
import type {Environment} from './env'

// A migratory school. A shared two-sided membrane, keel and twin trailing
// ribbons are animated in object space. Small changes in phase break lockstep.
function sail(){
  const positions:number[]=[],uv:number[]=[],index:number[]=[]
  const grid=(nx:number,nz:number,sample:(u:number,v:number)=>V3,part:number)=>{
    const base=positions.length/3
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const u=i/nx,v=j/nz,k=base+j*(nx+1)+i
      const p=sample(u,v)
      positions.push(p.x,p.y,p.z);uv.push(u+part*2,v)
      if(i<nx&&j<nz)index.push(k,k+nx+1,k+1,k+1,k+nx+1,k+nx+2)
    }
  }
  for(const s of [-1,1]){
    grid(22,9,(u,v)=>{
      const lead=-.87+u*.48+u*u*.89-.09*Math.exp(-u*12)
      const chord=.032+2.15*(1-u)**1.27
      return vec(s*(u*2.63),.21*sin(v*PI)*(1-u)+.14*u*u,lead+chord*v)
    },0)
    grid(2,13,(u,v)=>vec(s*(.119+v*.33)+(u-.5)*(.093-v*.082),.05+.06*sin(v*PI),.71+v*2.91),1)
    grid(3,7,(u,v)=>vec(s*(.205+v*.195)+(u-.5)*.15*(1-v*.81),.094-.23*v,-.69-.62*v),2)
  }
  grid(12,18,(u,v)=>{
    const width=Math.pow(sin(v*PI),.67)*(.382-.116*v)
    return vec(sin(u*TAU)*width,.081+cos(u*TAU)*width*.8,-1.08+2.64*v)
  },3)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeBoundingSphere()
  return g
}
const vertex=`
uniform float uClock;
varying vec3 vP;
varying vec2 vUv;
void main(){
 float beat=uClock*1.64+float(gl_InstanceID)*.97;
 vec3 p=position;
 float x=abs(p.x)*.38;
 float wave=sin(beat-.83*p.z-1.84*x);
 float tail=smoothstep(.71,3.62,p.z);
 p.y+=x*x*(.72*wave+.24)+tail*(.61*wave-.67);
 p.x+=tail*sin(beat*.57-p.z*1.5)*.39;
 p.x*=1.-x*x*.104*wave*wave;
 vP=(instanceMatrix*vec4(p,1.)).xyz;
 vUv=uv;
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
const fragment=`
varying vec3 vP;
varying vec2 vUv;
void main(){
 vec3 normal=normalize(cross(dFdx(vP),dFdy(vP)));
 vec2 q=vec2(mod(vUv.x,2.),vUv.y);
 float wing=1.-step(1.4,vUv.x);
 float veins=pow(max(0.,cos(22.*q.x+6.*q.y)),4.);
 float speck=pow(max(0.,sin(q.x*126.)),4.)*(1.-smoothstep(.034,.072,abs(q.y-.24-.086*sin(q.x*34.))));
 vec3 c=mix(vec3(.027,.101,.136),vec3(.16,.28,.26),q.y*veins);
 c=mix(c,vec3(.77,.28,.108),wing*smoothstep(.62,.86,q.x));
 c=mix(c,vec3(.77,.63,.42),wing*smoothstep(.91,.97,q.y));
 float glow=wing*(speck+.27*smoothstep(.956,1.,q.x));
 glow+=.47*step(1.5,vUv.x)*(1.-step(5.,vUv.x));
 vec3 col=c*(irradiance(vP,normal,.91)+uSunlight*(.08+.63*sat(dot(normal,uSun))));
 col+=vec3(.08,1.16,1.63)*glow;
 gl_FragColor=vec4(haze(col,vP),1.);
}`
// Center XZ, flying altitude, route radii, speed, count, adult scale.
const routes=[
  [4,520,79,121,86,12.6,5,2.34],
  [-56,324,36,206,125,17.3,7,5.65],
  [-602,-472,57,114,114,11.4,5,3.41],
  [-484,646,48,119,126,13.8,4,3.3],
  [769,-185,41,139,133,14.8,5,3.2],
  [-576,109,92,179,173,16.8,6,3.16],
  [336,-293,76,177,94,14.1,5,3.1],
  [34,439,28,78,78,11.6,4,4.04]
]
type Animal={route:number,index:number,scale:number,phase:number,y:number,shy:number}
export class Gliders{
  animals:Animal[]=[]
  flock:T.InstancedMesh
  previous=-50
  transform=new T.Object3D()
  constructor(scene:T.Scene,env:Environment,public land:Land){
    const roll=random(2341)
    for(let i=0;i<routes.length;i++){
      const count=routes[i][6]
      for(let j=0;j<count;j++)this.animals.push({route:i,index:j,scale:routes[i][7]*(j===0?1:.41+roll()*.41),phase:roll()*TAU,y:0,shy:0})
    }
    const m=this.flock=new T.InstancedMesh(sail(),env.mat(vertex,fragment,{side:T.DoubleSide}),this.animals.length)
    m.name='Tide gliders'
    m.layers.enable(2);m.frustumCulled=false
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(m)
  }
  update(time:number,observer:V3,flags?:Set<string>){
    const dt=time-this.previous
    this.previous=time
    const body=this.transform
    let instances=0
    for(let id=0;id<this.animals.length;id++){
      const a=this.animals[id]
      const [cx,cz,h,rx,rz,speed]=routes[a.route]
      if(a.route===routes.length-1&&!flags?.has('silence'))continue
      if(flags?.has('lift')&&a.route!==2)continue
      const f=a.index
      const band=(f%2?1:-1)*Math.ceil(f/2)*7.7
      const theta=time*speed/rx-a.route*1.76-f*.114+(a.route===0?2.37:0)
      const x=cx+(rx+band)*sin(theta),z=cz-(rz+band)*cos(theta)
      const d=Math.hypot(x-observer.x,z-observer.z)
      if(d>740){a.y=0;continue}
      const dx=rx*cos(theta),dz=rz*sin(theta)
      const inv=1/Math.hypot(dx,dz)
      const nearPlayer=d<27&&Math.abs(a.y-observer.y)<13
      a.shy=damp(a.shy,nearPlayer?13:0,nearPlayer?2.7:.43,clamp(dt,0,.1))
      const floor=max(this.land.height(x,z),this.land.height(x+dx*inv*27,z+dz*inv*27))
      const altitude=max(floor+18,h+6*sin(theta*2.1+a.phase)+f*1.47)+a.shy
      if(dt<0||dt>.54||!a.y)a.y=altitude
      const old=a.y
      a.y=max(floor+8,damp(a.y,altitude,1.08,dt))
      body.position.set(x,a.y,z)
      body.rotation.set(clamp((a.y-old)/max(.01,dt*speed),-.22,.28)*.59+.063*sin(time+a.phase),
        -Math.atan2(dx,-dz),-.19+.19*sin(time*.52+a.phase),'YXZ')
      body.scale.setScalar(a.scale)
      body.updateMatrix()
      this.flock.setMatrixAt(instances++,body.matrix)
    }
    this.flock.count=instances
    this.flock.instanceMatrix.needsUpdate=true
  }
}
