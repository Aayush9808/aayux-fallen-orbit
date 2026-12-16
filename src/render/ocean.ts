import * as T from 'three'
import { cos, sin, TAU, vec, type V3 } from '../core/math'
import { Environment } from './env'
const vertex=`
uniform float uClock,uStorm;
varying vec3 vP;
varying vec2 vGrad;
void wave(vec2 d, float rate,float amp,vec2 p,inout float y){
  float phase=dot(p,d)+uClock*rate;
  y+=sin(phase)*amp;
  vGrad+=cos(phase)*d*amp;
}
void main(){
  vec2 p=position.xz+floor(cameraPosition.xz/4.)*4.;
  float y=0.;
  vGrad=vec2(0.);
  wave(vec2(.19,.24),1.73,.19,p,y); wave(vec2(.44,-.26),2.24,.107,p,y);
  wave(vec2(-.29,.87),3.,.063,p,y); wave(vec2(1.36,.4),3.72,.037,p,y);
  float a=(1.+1.5*uStorm)*(1.-smoothstep(250.,1100.,length(position.xz)));
  vP=vec3(p.x,y*a,p.y);
  vGrad*=a;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
const fragment=`
uniform sampler2D tMirror;
uniform mat4 uWaterVP;
uniform float uReflection;
varying vec3 vP;
varying vec2 vGrad;
void main(){
 vec3 v=cameraPosition-vP;
 float dst=length(v);
 v/=dst;
 vec2 p=vP.xz;
 float depth=vP.y-altitude(p);
 float shore=1.-smoothstep(.0,3.,depth);
 float t=uClock*.042;
 vec2 q=vec2(t,-t*.48);
 vec2 chop=(texture2D(tNoise,p*.004+q*.124).rg-.5)*.11;
 chop+=(texture2D(tNoise,p*.009-q*.183).rg-.5)*.094;
 chop+=(texture2D(tNoise,p*.023+q*.38).rg-.5)*.063;
 vec2 slope=vGrad+chop*(1.+uStorm*1.6);
 vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
 vec3 r=reflect(-v,n);
 vec3 ambient=vec3(.006,.073,.097);
 vec3 shallow=vec3(.017,.216,.223);
 vec3 base=mix(shallow,ambient,smoothstep(0.,17.,depth));
 base*=.8+.28*noise2(p*.048+vec2(8.7,5.));
 float shade=shadow(vP,vec3(0.,1.,0.))*cloudShade(vP);
 float sun=sat(dot(uSun,r));
 float fresnel=.045+.815*pow(1.-sat(dot(n,v)),3.25);
 vec3 reflection=airColor(r)*.68;
 if(uReflection>.5){
    vec4 pr=uWaterVP*vec4(vP,1.);
    vec2 uv=pr.xy/pr.w*.5+.5;
    float border=smoothstep(.0,.057,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
    vec2 distort=-slope*.048*border*min(2.,.83+120./dst);
    reflection=mix(reflection,texture2D(tMirror,clamp(uv+distort,.001,.999)).rgb,border);
 }
 vec3 irradiated=base*(uAmbient*.58+uSunlight*(.27+sat(dot(n,uSun))*.26)*shade);
 vec3 c=mix(irradiated,reflection*.51,fresnel);
 c+=uSunlight*shade*(7.*pow(sun,995.)+.45*pow(sun,86.));
 // A shallow-water breaker trails the moving intersection of wave and shore.
 if(depth<4.){
    float f=turbulence(p*1.14+chop*5.+q);
    float lace=sin(depth*4.-uClock*2.4+f*5.)*.2;
    float foam=smoothstep(.43,.61,f+lace-depth*.155+.17)*shore;
    c=mix(c,(uAmbient+uSunlight*shade*.37)*.86,foam);
 }
 float rain=smoothstep(.958,.994,texture2D(tNoise,p*.014+uClock*.037).b);
 c+=rain*uStorm*uAmbient;
 gl_FragColor=vec4(haze(c,vP),1.);
}`
export class Ocean {
  mesh:T.Mesh
  camera=new T.PerspectiveCamera()
  constructor(scene:T.Scene,public env:Environment) {
    const geo=new T.BufferGeometry(),verts=[0,0,0],idx:number[]=[]
    const sides=192,levels=125
    for(let j=0;j<levels;j++)for(let i=0;i<sides;i++){
      const a=i/sides*TAU,r=(j+1)*.37+Math.pow((j+1)/levels,4)*4200
      verts.push(sin(a)*r,0,cos(a)*r)
      const k=1+i+j*sides,h=1+(i+1)%sides+j*sides
      if(j===0)idx.push(0,k,h)
      else idx.push(k-sides,k,h,k-sides,h,h-sides)
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(idx)
    this.mesh=new T.Mesh(geo,env.mat(vertex,fragment,{side:T.DoubleSide}))
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=8
    this.mesh.name='Tide'
    scene.add(this.mesh)
    this.camera.layers.set(2)
  }
  setMirror(camera:T.PerspectiveCamera){
    const mirror=this.camera
    const dir=camera.getWorldDirection(vec())
    mirror.position.copy(camera.position);mirror.position.y*=-1
    dir.y*=-1
    mirror.up.copy(camera.up).applyQuaternion(camera.quaternion)
    mirror.up.y*=-1
    mirror.lookAt(dir.add(mirror.position))
    mirror.fov=camera.fov;mirror.aspect=camera.aspect;mirror.far=camera.far;mirror.near=camera.near
    mirror.updateProjectionMatrix()
    mirror.updateMatrixWorld()
    this.env.waterVP.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
  }
}
