uniform sampler2D tNoise, tTopo, tSky, tClouds;
uniform highp sampler2DShadow tShadow, tFarShadow;
uniform mat4 uVP,uFarVP;
uniform float uShadow,uClock,uDay,uStorm,uDusk,uWet,uFlash,uAz,uMirrorPass,uScale;
uniform vec3 uSun,uAmbient,uSunlight,uHorizon,uFog,uHaze,uAvatar;
uniform vec4 uImpact,uBolt,uScan;
uniform vec3 uImpactColor;
uniform int uLightCount;
uniform vec4 uLocalLights[8];
uniform vec3 uLightTint[8];
const float PI=3.14159265;
const float TAU=6.2831853;
float sat(float x){ return clamp(x,0.,1.); }
float sq(float x){return x*x;}
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise2(vec2 p){return textureLod(tNoise,p/256.0,0.).r;}
float turbulence(vec2 p){
  return noise2(p)*.54+noise2(mat2(1.6,-1.2,1.2,1.6)*p+41.51)*.26+noise2(p*4.21)*.14+noise2(p*9.03)*.06;
}
float altitude(vec2 xz){return textureLod(tTopo,(clamp(xz/1.5,-768.,768.)+768.5)/1537.,0.).r;}
vec2 skyUV(vec3 d){
  return vec2(.606+(atan(d.x,-d.z)-uAz)/TAU,asin(clamp(d.y,0.,1.))*.6366198);
}
vec3 airColor(vec3 d){
  float c=sat(dot(d,uSun));
  float g=pow(c,8.);
  return mix(uFog,uHorizon,g*.38)+uSunlight*(.021*g+.051*pow(c,64.))*(.68+uDusk*.51);
}
vec3 haze(vec3 base,vec3 p){
  vec3 diff=p-cameraPosition;
  float dst=max(length(diff),.01);
  vec3 d=diff/dst;
  float mist=mix(.005,.8,uStorm);
  float heightFactor=exp2(-max(0.,p.y*.014+cameraPosition.y*.006));
  float density=(.00047+.00058*heightFactor+mist*.0031);
  if(dst>84.&&p.y<148.){
    vec2 fogUV=(p.xz+cameraPosition.xz)*.004+vec2(uClock*.021,-uClock*.009);
    float band=exp2(-max(0.,p.y-5.)*.058);
    float vapour=smoothstep(.12,.74,noise2(fogUV)*.7+noise2(fogUV*2.73)*.3);
    density+=band*smoothstep(84.,239.,dst)*(.0005+.00167*vapour)*(.53+uDusk*.61+uStorm);
  }
  float depth=max(0.,dst-13.);
  float a=1.-exp2(-depth*density);
  vec3 air=airColor(d);
  vec3 c=mix(base,air,a);
  float ring=abs(length(p-uScan.xyz)-uScan.w);
  c+=vec3(.04,1.08,1.2)*(1.-smoothstep(.1,2.4,ring))*(1.-smoothstep(55.,94.,uScan.w));
  return c;
}
float cloudShade(vec3 p) {
  vec2 q=(p.xz-uSun.xz*p.y/max(.32,uSun.y))*.005+vec2(-uClock*.017,uClock*.009);
  return mix(.5,1.,smoothstep(.24,.53,noise2(q)*.73+noise2(q*2.3)*.27));
}
float shadowPCF(highp sampler2DShadow tex, vec3 uv, float res){
  vec2 o=vec2(.72,.25)/res;
  return .25*(texture(tex,vec3(uv.xy+o,uv.z))+texture(tex,vec3(uv.xy-o,uv.z))+
    texture(tex,vec3(uv.xy+vec2(-o.y,o.x),uv.z))+texture(tex,vec3(uv.xy-vec2(-o.y,o.x),uv.z)));
}
float shadow(vec3 p,vec3 n){
  if(uShadow<.5 || uMirrorPass>.5)return 1.;
  vec3 uv=(uVP*vec4(p+n*.036,1.)).xyz*.5+.5;
  uv.z-=.000205;
  float d=max(abs(uv.x-.5),abs(uv.y-.5));
  float nearShadow=1.;
  if (d<.5) nearShadow=shadowPCF(tShadow,uv,uShadow);
  if (d<.46)return nearShadow;
  vec3 f=(uFarVP*vec4(p+n*.24,1.)).xyz*.5+.5;
  f.z-=.00033;
  float farFade=1.-smoothstep(.42,.49,max(abs(f.x-.5),abs(f.y-.5)));
  float farShadow=farFade>0.?mix(1.,texture(tFarShadow,f),farFade):1.;
  return mix(nearShadow,farShadow,smoothstep(.46,.5,d));
}
vec3 source(vec3 c,vec4 l,vec3 n,vec3 p) {
  vec3 delta=l.xyz-p;
  float d2=dot(delta,delta);
  return c*max(0.,l.w-d2*.17)/(.61+d2)*(.23+.77*sat(dot(n,delta*inversesqrt(d2+.00001))));
}
vec3 irradiance(vec3 p,vec3 n,float ao){
  float hemi=.51+.49*n.y;
  vec3 a=uAmbient*(vec3(.43,.344,.295)+hemi*vec3(.55,.66,.78));
  a+=source(uImpactColor,uImpact,n,p)+source(vec3(.2,.85,1.),uBolt,n,p);
  if(uLightCount>0&&distance(cameraPosition,p)<56.){
    vec3 pool=vec3(0.);
    for(int i=0;i<8;i++){
      if(i>=uLightCount)break;
      pool+=source(uLightTint[i],uLocalLights[i],n,p);
    }
    a+=pool*(.83-.65*uDay+.346*uStorm);
  }
  vec3 suit=uAvatar+vec3(0.,1.5,0.)-p;
  a+=vec3(.146,.21,.24)*max(0.,1.-uDay*.94)*5./(1.+dot(suit,suit));
  return a*ao;
}
vec3 specular(vec3 n,vec3 v,float rough,vec3 f0){
  vec3 h=normalize(v+uSun);
  float hn=sat(dot(n,h)), hv=sat(dot(h,v));
  float a2=pow(rough,4.);
  float dist=a2/(PI*sq(hn*hn*(a2-1.)+1.)+.00004);
  vec3 F=f0+(1.-f0)*pow(1.-hv,5.);
  float k=sq(rough+1.)*.125;
  float g=4.*mix(sat(dot(n,v)),1.,k)*mix(sat(dot(n,uSun)),1.,k);
  return min(F*dist/g,vec3(12.));
}
