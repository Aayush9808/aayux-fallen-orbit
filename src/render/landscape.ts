import * as T from 'three'
import { createNoise2D } from 'simplex-noise'
import { d2, clamp, random, cos, sin, TAU, sq, min, max, abs, type Point } from '../core/math'
import { Land, GRID, STRIDE, EXTENT, UNIT } from '../world/land'
import { Environment } from './env'
import terrain from './terrain.glsl?raw'
const normalShader=`
attribute vec3 info;
varying vec3 vP,vN,vInfo;
void main(){
  vInfo=info;vP=position;vN=normal;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`

type Tile={x:number,z:number,ix:number,iz:number,mesh:T.Mesh,lod:number,cache:(T.BufferGeometry|undefined)[]}
const tileSize=64
const tileWorld=tileSize*UNIT
const mountainNoise=createNoise2D(random(87))

export class Landscape {
  tiles:Tile[]=[]
  mat:T.ShaderMaterial
  land:Land
  constructor(env:Environment,scene:T.Scene,land:Land){
    this.land=land
    this.mat=env.mat(normalShader,terrain)
    for(let iz=0;iz<GRID;iz+=tileSize)for(let ix=0;ix<GRID;ix+=tileSize){
      let high=-25
      for(let j=0;j<=tileSize;j+=2)for(let i=0;i<=tileSize;i+=2)high=max(high,land.data[ix+i+(iz+j)*STRIDE])
      if(high<-3)continue
      const x=(ix+32)*UNIT-EXTENT,z=(iz+32)*UNIT-EXTENT
      const mesh=new T.Mesh(new T.BufferGeometry(),this.mat)
      mesh.layers.enable(1);mesh.layers.enable(2)
      mesh.name='Island '+ix+','+iz
      this.tiles.push({x,z,ix,iz,mesh,lod:-1,cache:[]})
      scene.add(mesh)
    }
    const peaks=this.distantPeaks()
    const mesh=new T.Mesh(peaks,this.mat)
    mesh.layers.enable(2)
    mesh.name='Outer range'
    scene.add(mesh)
  }
  build(tile:Tile,step:number){
    const count=tileSize/step,side=count+3,N=side*side
    const positions=new Float32Array(N*3)
    const normals=new Float32Array(N*3)
    const info=new Uint8Array(N*3)
    const tris=new Uint16Array((side-1)*(side-1)*6)
    const land=this.land,h=land.data
    let star=0,k=0,u=0
    for(let j=-1;j<=count+1;j++) for(let i=-1;i<=count+1;i++){
      const x=tile.ix+clamp(i,0,count)*step,z=tile.iz+clamp(j,0,count)*step
      const n=z*STRIDE+x, y=h[n]
      const skirt=i<0||j<0||i>count||j>count
      positions[k]=x*UNIT-EXTENT;positions[k+1]=skirt?y-max(3.,step*1.8):y;positions[k+2]=z*UNIT-EXTENT
      const dx=h[n-1]-h[n+1]||0,dz=h[n-STRIDE]-h[n+STRIDE]||0
      const inv=1/Math.sqrt(dx*dx+dz*dz+4*UNIT*UNIT)
      normals[k]=dx*inv;normals[k+1]=2*UNIT*inv;normals[k+2]=dz*inv
      info[k]=land.path[n];info[k+1]=land.cover[n]
      const c=(h[n-3]+h[n+3]+h[n-STRIDE*3]+h[n+STRIDE*3])*.25-y
      info[k+2]=clamp(.94-c*.104,.41,1)*255
      k+=3
      if(i<=count&&j<=count) {
        tris[u++]=star;tris[u++]=star+side;tris[u++]=star+1
        tris[u++]=star+side;tris[u++]=star+side+1;tris[u++]=star+1
      }
      star++
    }
    const geom=new T.BufferGeometry()
    geom.setAttribute('position',new T.BufferAttribute(positions,3))
    geom.setAttribute('normal',new T.BufferAttribute(normals,3))
    geom.setAttribute('info',new T.BufferAttribute(info,3,true))
    geom.setIndex(new T.BufferAttribute(tris,1))
    geom.computeBoundingSphere()
    return geom
  }
  update(p:Point,detail:number) {
    const far=sq(2310), near=sq(157*detail+45), mid=sq(324*detail+60), distant=sq(662*detail+110)
    for(const tile of this.tiles) {
      const ds=d2(p.x,p.z,tile.x,tile.z)
      tile.mesh.visible=ds<far
      if(!tile.mesh.visible)continue
      const lod=ds<near?0:ds<mid?1:ds<distant?2:3
      if(tile.lod!==lod){
        if(!tile.cache[lod])tile.cache[lod]=this.build(tile,1<<lod)
        tile.mesh.geometry=tile.cache[lod]!
        tile.lod=lod
      }
      if(ds>near*2.35&&tile.cache[0]){
        tile.cache[0].dispose();tile.cache[0]=undefined
      }
    }
  }
  distantPeaks(){
    const geo=new T.BufferGeometry()
    const vertices:number[]=[],inf:number[]=[],idx:number[]=[]
    const n=1024,m=45
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const a=TAU*i/n, r=1570+j*34+195*mountainNoise(5*cos(a),5*sin(a))
      const x=r*sin(a),z=r*cos(a)
      const n1=mountainNoise(x*.0018,z*.0018)
      const ridge=1-abs(mountainNoise(x*.003,z*.003))
      const n3=mountainNoise(x*.009,z*.009)
      const y=(38+140*n1+116*ridge+36*n3+mountainNoise(x*.013,z*.013)*25+228*mountainNoise(x*.00053,z*.00053))*sin(j/m*Math.PI)-40
      vertices.push(x,y,z);inf.push(0,.32,.88)
      if(i<n&&j<m){
        const k=i+j*(n+1)
        idx.push(k,k+n+1,k+1,k+n+1,k+n+2,k+1)
      }
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setAttribute('info',new T.Float32BufferAttribute(inf,3))
    geo.setIndex(idx);geo.computeVertexNormals()
    return geo
  }
}
