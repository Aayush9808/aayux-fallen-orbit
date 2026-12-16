import * as T from 'three'
import { Environment } from './env'
import { Landscape } from './landscape'
import { Ocean } from './ocean'
import { clamp, min, max, vec, type V3 } from '../core/math'
import type { Land } from '../world/land'
import type { Settings } from './settings'
import finish from './finish.glsl?raw'

const fullscreen=`
varying vec2 uv0;
void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`
const blur=`
uniform sampler2D source;
uniform vec2 stepUV;
uniform float threshold;
varying vec2 uv0;
vec3 getColor(vec2 offset){
  vec3 c=texture2D(source,uv0+offset).rgb;
  float l=dot(c,vec3(.299,.587,.114));
  return min(c,vec3(5.))*max(0.,l-threshold)/(l+.0001);
}
void main(){
  vec3 c=getColor(vec2(0.))*.227027;
  vec2 d=1.384615*stepUV, e=3.230769*stepUV;
  c+=(getColor(d)+getColor(-d))*.316216;
  c+=(getColor(e)+getColor(-e))*.07027;
  gl_FragColor=vec4(c,1.);
}`
function depthTarget(w:number,h:number,comparison=false){
  const tex=new T.DepthTexture(w,h,T.UnsignedIntType)
  if(comparison) {
    tex.compareFunction=T.LessEqualCompare
    tex.magFilter=tex.minFilter=T.LinearFilter
  }
  const target=new T.WebGLRenderTarget(w,h,{type:comparison?T.UnsignedByteType:T.HalfFloatType,depthTexture:tex})
  return target
}
function colorTarget(depth=false){
  return new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:depth})
}
function cascade(radius:number){
  const cam=new T.OrthographicCamera(-radius,radius,radius,-radius,.1,radius*5+300)
  cam.layers.set(1)
  return cam
}
export class Pipeline{
  renderer:T.WebGLRenderer
  readonly env=new Environment()
  readonly scene=new T.Scene()
  readonly camera=new T.PerspectiveCamera(63,1,.1,6000)
  readonly screen=new T.Scene()
  readonly ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  readonly mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial())
  readonly main=depthTarget(1,1)
  readonly nearMap=depthTarget(2048,2048,true)
  readonly farMap=depthTarget(1536,1536,true)
  readonly depthMat=new T.MeshDepthMaterial({side:T.DoubleSide})
  readonly mirror=colorTarget(true)
  readonly nearCam=cascade(39)
  readonly farCam=cascade(212)
  readonly bufA=colorTarget()
  readonly bufB=colorTarget()
  readonly blurMat=new T.ShaderMaterial({uniforms:{source:{value:null},stepUV:{value:new T.Vector2()},threshold:{value:.85}},vertexShader:fullscreen,fragmentShader:blur,depthTest:false,depthWrite:false})
  readonly finalMat=new T.ShaderMaterial({uniforms:{
    tScene:{value:this.main.texture},tDepth:{value:this.main.depthTexture},tBloom:{value:this.bufB.texture},
    px:{value:new T.Vector2()},exposure:{value:.91},focus:{value:0},glare:{value:0},sunScreen:{value:new T.Vector2()},
    grain:{value:.015},hit:{value:0},travel:{value:0},tint:{value:vec(1,1,1)},fade:{value:1}
  },vertexShader:fullscreen,fragmentShader:finish,depthTest:false,depthWrite:false})
  terrain!:Landscape
  ocean!:Ocean
  width=1
  height=1
  frame=0
  quality=''
  adaptiveScale=1
  average=16
  adaptTime=0
  detail=1
  params={hit:0,travel:0,focus:0,fade:1,exposure:1}
  constructor(canvas:HTMLCanvasElement, public settings:Settings) {
    this.renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,stencil:false,powerPreference:'high-performance'})
    if(!this.renderer.extensions.has('EXT_color_buffer_float')&&!this.renderer.extensions.has('EXT_color_buffer_half_float'))
      throw new Error('Floating point color targets are unavailable on this GPU.')
    this.renderer.info.autoReset=false
    this.renderer.setClearColor(0x142329)
    this.depthMat.colorWrite=false
    this.mesh.frustumCulled=false
    this.screen.add(this.mesh)
  }
  async init(land:Land){
    await this.env.init(land,this.scene)
    this.terrain=new Landscape(this.env,this.scene,land)
    this.ocean=new Ocean(this.scene,this.env)
    this.env.set('tShadow',this.nearMap.depthTexture)
    this.env.set('tFarShadow',this.farMap.depthTexture)
    this.env.set('tMirror',this.mirror.texture)
    this.resize()
  }
  resize(){
    const size=this.renderer.domElement.getBoundingClientRect()
    const w=max(1,Math.round(size.width)),h=max(1,Math.round(size.height))
    const q=this.quality=this.settings.quality
    const scale=q==='ultra'?1.6:q==='high'?1.15:q==='adaptive'?this.adaptiveScale:.74
    const pixels=(q==='ultra'?5.4:q==='high'?2.8:q==='adaptive'?2.35*scale*scale:.98)*1e6
    const res=min(Math.sqrt(pixels/(w*h)),scale*min(1.18,window.devicePixelRatio))
    const W=this.width=max(1,Math.round(w*res)),H=this.height=max(1,Math.round(h*res))
    this.renderer.setSize(W,H,false)
    this.camera.aspect=w/h
    this.camera.updateProjectionMatrix()
    this.main.setSize(W,H)
    const ratio=q==='ultra'?.5:q==='performance'?.25:.34
    this.mirror.setSize(max(1,W*ratio|0),max(1,H*ratio|0))
    this.bufA.setSize(max(1,W/4|0),max(1,H/4|0))
    this.bufB.setSize(this.bufA.width,this.bufA.height)
    this.finalMat.uniforms.px.value.set(1/W,1/H)
    const shadows=q==='ultra'?3072:q==='performance'?1024:2048
    this.nearMap.setSize(shadows,shadows)
    this.env.set('uScale',res)
    this.env.set('uShadow',shadows)
    this.detail=q==='performance'?.57:q==='ultra'?1.36:q==='adaptive'?min(1,this.adaptiveScale+.1):1
    this.frame=0
  }
  adapt(seconds:number){
    if(this.settings.quality!=='adaptive'||seconds>.18||seconds<=0||this.frame<15)return
    this.average+=.04*(seconds*1000-this.average)
    this.adaptTime+=seconds
    if(this.adaptTime<2.5)return
    this.adaptTime=0
    const next=clamp(this.adaptiveScale+(this.average>21.8?-.10:this.average<17.35?.05:0),.60,1.18)
    if(Math.abs(next-this.adaptiveScale)>.03){this.adaptiveScale=next;this.resize()}
  }
  drawShadow(cam:T.OrthographicCamera,target:T.WebGLRenderTarget,mat:T.Matrix4){
    const light=this.env.sun
    const center=this.camera.position.clone()
    // Lock the shadow grid to world space rather than resampling at sub-texel offsets.
    cam.position.copy(center).addScaledVector(light,cam.right*2.5+150)
    cam.lookAt(center)
    cam.updateMatrixWorld()
    mat.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    const o=vec().applyMatrix4(mat).multiplyScalar(target.width/2)
    const snap=vec(o.x-Math.round(o.x),o.y-Math.round(o.y),0).multiplyScalar(2*cam.right/target.width).applyQuaternion(cam.quaternion)
    cam.position.add(snap)
    cam.updateMatrixWorld()
    mat.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    this.renderer.setRenderTarget(target)
    this.renderer.render(this.scene,cam)
  }
  draw(time:number,pos:V3,phase=time){
    const {renderer:r,env,scene,camera:cam}=this
    if(this.quality!==this.settings.quality)this.resize()
    r.info.reset()
    cam.updateMatrixWorld()
    this.terrain.update(cam.position,this.detail)
    env.update(time,pos,this.settings.flash,phase)
    const fast=this.quality==='performance'
    for(const m of env.shadowVariants)m.mesh.material=m.depth
    scene.overrideMaterial=this.depthMat
    this.drawShadow(this.nearCam,this.nearMap,env.mainVP)
    if(this.frame% (fast?8:4)===0)this.drawShadow(this.farCam,this.farMap,env.farVP)
    scene.overrideMaterial=null
    for(const m of env.shadowVariants)m.mesh.material=m.regular
    const reflect=cam.position.y>0&&!fast
    if(reflect){
      this.ocean.setMirror(cam)
      env.set('uMirrorPass',1)
      r.setRenderTarget(this.mirror)
      r.render(scene,this.ocean.camera)
      env.set('uMirrorPass',0)
    }
    env.set('uReflection',reflect?1:0)
    r.setRenderTarget(this.main)
    r.render(scene,cam)
    const blurPass=(tex:T.Texture,target:T.WebGLRenderTarget,x:number,y:number,threshold:number)=>{
      this.blurMat.uniforms.source.value=tex
      this.blurMat.uniforms.stepUV.value.set(x/target.width,y/target.height)
      this.blurMat.uniforms.threshold.value=threshold
      r.setRenderTarget(target)
      r.render(this.screen,this.ortho)
    }
    this.mesh.material=this.blurMat
    blurPass(this.main.texture,this.bufA,1,0,.95)
    blurPass(this.bufA.texture,this.bufB,0,1,0)
    if(!fast){
      blurPass(this.bufB.texture,this.bufA,2.7,0,0)
      blurPass(this.bufA.texture,this.bufB,0,2.7,0)
    }
    const u=this.finalMat.uniforms
    const loc=env.sun.clone().multiplyScalar(3600).add(cam.position).project(cam)
    u.sunScreen.value.set(loc.x*.5+.5,loc.y*.5+.5)
    const skyVisible=loc.z<1&&Math.abs(loc.x)<1.5&&Math.abs(loc.y)<1.5
    u.glare.value=skyVisible?env.weather.day*(1-env.weather.storm):0
    u.hit.value=this.params.hit;u.focus.value=this.params.focus
    u.fade.value=this.params.fade;u.travel.value=this.params.travel
    u.exposure.value=this.params.exposure*(.81+.7*(1-env.weather.day)+.13*env.weather.storm)
    this.mesh.material=this.finalMat
    r.setRenderTarget(null)
    r.render(this.screen,this.ortho)
    this.frame++
  }
}
