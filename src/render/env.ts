import * as T from 'three'
import { sin, cos, PI, TAU, vec, smooth, clamp, max, min, mix, random, type V3 } from '../core/math'
import type { Land } from '../world/land'
import { STRIDE } from '../world/land'
import lighting from './lighting.glsl?raw'
import sky from './sky.glsl?raw'

const files=import.meta.glob<string>('../../assets/textures/*.webp',{query:'?url',eager:true,import:'default'})
export type Uniforms=Record<string,T.IUniform>
import { windState } from '../world/weather'

export class Environment {
  readonly u:Uniforms={}
  readonly textures:Record<string,T.Texture>={}
  readonly shadowVariants:{mesh:T.Mesh,depth:T.Material,regular:T.Material}[]=[]
  readonly sun=vec()
  readonly ambient=vec()
  readonly sunlight=vec()
  readonly horizon=vec()
  readonly fog=vec()
  readonly avatar=vec()
  readonly haze=vec()
  readonly pulse=new T.Vector4(0,0,0,-100)
  readonly impact=new T.Vector4(0,0,0,0)
  readonly impactColor=vec(0,0,0)
  readonly bolt=new T.Vector4(0,0,0,0)
  readonly mainVP=new T.Matrix4()
  readonly farVP=new T.Matrix4()
  readonly waterVP=new T.Matrix4()
  weather = windState(0)
  sky!:T.Mesh
  set(name:string,value:unknown){
    if(this.u[name])this.u[name].value=value
    else this.u[name]={value}
  }
  async init(land:Land,scene:T.Scene){
    const loader = new T.TextureLoader()
    await Promise.all(Object.entries(files).map(async ([name,path])=>{
      const id=name.split('/').pop()!.split('.')[0].replace('-n','N')
      const tex=await loader.loadAsync(path)
      this.textures[id]=tex
      tex.wrapT=tex.wrapS=T.RepeatWrapping
      if(id==='sky'||id==='clouds')tex.wrapT=T.ClampToEdgeWrapping
      tex.anisotropy= id==='sky'||id==='clouds'?1:4
      tex.name=id
      this.set('t'+id[0].toUpperCase()+id.slice(1),tex)
    }))
    const randomGen=random(97), noise=new Uint8Array(256*256*4)
    for(let i=0;i<noise.length;i++)noise[i]=randomGen()*256
    const tNoise=new T.DataTexture(noise,256,256)
    tNoise.wrapS=tNoise.wrapT=T.RepeatWrapping
    tNoise.magFilter=T.LinearFilter
    tNoise.minFilter=T.LinearMipmapLinearFilter
    tNoise.generateMipmaps=true
    tNoise.needsUpdate=true
    // Filterable high precision topography for the ocean, vegetation and slope shadows.
    const map=new Uint16Array(land.data.length)
    for(let i=0;i<map.length;i++)map[i]=T.DataUtils.toHalfFloat(land.data[i])
    const tTopo=new T.DataTexture(map,STRIDE,STRIDE,T.RedFormat,T.HalfFloatType)
    tTopo.magFilter=tTopo.minFilter=T.LinearFilter
    tTopo.needsUpdate=true
    for(const [k,v] of Object.entries({
      tNoise,tTopo,uSun:this.sun,uSunlight:this.sunlight,uAmbient:this.ambient,uHorizon:this.horizon,uFog:this.fog,uHaze:this.haze,
      uClock:0,uDay:1,uStorm:0,uDusk:0,uWet:0,uFlash:0,uAz:0,uAvatar:this.avatar,uScan:this.pulse,uImpact:this.impact,uBolt:this.bolt,uImpactColor:this.impactColor,
      tShadow:null,tFarShadow:null,tMirror:null,uVP:this.mainVP,uFarVP:this.farVP,uWaterVP:this.waterVP,uShadow:0,uReflection:0,uScale:1,uMirrorPass:0,
    }))this.set(k,v)
    this.sky=new T.Mesh(new T.SphereGeometry(4900,48,24),this.mat(`
      varying vec3 vD;
      void main(){
        vD=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0);
        gl_Position=p.xyww;
      }`,sky,{side:T.BackSide,depthWrite:false}))
    this.sky.frustumCulled=false
    this.sky.renderOrder=100
    this.sky.layers.enable(2)
    scene.add(this.sky)
    this.update(0,vec(8,68,680))
  }
  update(t:number,pos:V3,flash=true,phase=t){
    const w=this.weather=windState(phase)
    const {day,dusk,storm,wet}=w, fl=flash?w.flash:0
    const a=phase/1030*TAU+.245
    // The moon takes over as the key light after sunset.
    const az=.29+(a-.245)+.08*sin(phase*.003)
    const elev=.56*sin(a)+.065
    this.sun.set(sin(az),max(.1,Math.abs(elev)), -cos(az)).normalize()
    this.avatar.copy(pos)
    this.sunlight.set(mix(.14,3.9,day),mix(.24,3.62,day)-dusk*.99,mix(.46,3.25,day)-dusk*1.75).multiplyScalar(1-.93*storm)
    this.ambient.set(.075+day*.273,.139+day*.417,.224+day*.511).multiplyScalar(1-.26*storm)
    this.horizon.set(.089+day*.73+dusk*.29,.168+day*.69-dusk*.21,.246+day*.69-dusk*.56).multiplyScalar(1-.7*storm)
    this.fog.set(.038+day*.223+dusk*.021,.082+day*.351,.134+day*.462-dusk*.146).multiplyScalar(1-.61*storm)
    this.haze.set(.095+day*.42+dusk*.28,.143+day*.386,.222+day*.362-dusk*.1)
    this.sunlight.addScalar(fl*1.25)
    this.ambient.addScaledVector(temp.set(.44,.7,.97),fl*1.8)
    this.horizon.addScaledVector(temp.set(.57,.76,1),fl)
    this.fog.addScaledVector(temp.set(.5,.76,1),fl)
    this.set('uClock',t%24000);this.set('uDay',day);this.set('uStorm',storm);this.set('uDusk',dusk)
    this.set('uWet',wet);this.set('uFlash',fl);this.set('uAz',az)
  }
  mat(vertexShader:string,fragmentShader:string,params:T.ShaderMaterialParameters={}){
    return new T.ShaderMaterial({uniforms:this.u,vertexShader,fragmentShader: lighting+'\n'+fragmentShader,...params})
  }
}
const temp=vec()
