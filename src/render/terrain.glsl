uniform sampler2D tBasalt,tBasaltN,tHeath,tHeathN,tTrail,tTrailN,tStrand,tStrandN;
varying vec3 vP,vN,vInfo;

void main(){
  vec3 p=vP;
  vec3 n=normalize(vN);
  float dst=length(cameraPosition-p);
  vec3 V=(cameraPosition-p)/max(.001,dst);
  // Axis-projected outcrop strata, with taller streaks on steep faces.
  vec3 tri=pow(abs(n),vec3(5.));
  tri/=dot(tri,vec3(1.));
  vec2 a=p.zy*vec2(.076,.125);
  vec2 b=p.xz*.091;
  vec2 c=p.xy*vec2(.076,.125);
  vec3 stone=texture2D(tBasalt,a).rgb*tri.x+texture2D(tBasalt,b).rgb*tri.y+texture2D(tBasalt,c).rgb*tri.z;
  vec2 ground=p.xz+vec2(.18,.24)*sin(p.zx*.64);
  vec3 grass=texture2D(tHeath,ground*.097).rgb;
  vec3 sand=texture2D(tStrand,p.xz*.164).rgb;
  vec3 path=texture2D(tTrail,ground*.184).rgb;
  vec2 local=texture2D(tNoise,p.xz*.00035).rg;
  float varied=local.x*.71+.29*local.y;
  float chips=stone.r-.4;
  float trail=smoothstep(.12,.85,vInfo.x+chips*.55+(varied-.5)*.38);
  float meadowFactor=smoothstep(.45,.89,n.y+chips*.48+varied*.08);
  float shore=(1.-smoothstep(1.8,5.4,p.y+varied*2.+chips*3.))*meadowFactor;
  float heath=smoothstep(.12,.87,vInfo.y+chips*.7+varied*.1);
  float damp=1.-smoothstep(.1,1.65,p.y+chips*1.2);
  float snow=smoothstep(115.,151.,p.y+varied*25.+chips*18.+43.*(1.-smoothstep(-520.,-250.,p.z))*smoothstep(0.,340.,p.x))*
    smoothstep(.38,.87,n.y+chips*.52+.2*varied);
  float ash=1.-smoothstep(156.,310.,distance(p.xz,vec2(595.,135.)));
  float rust=1.-smoothstep(100.,390.,distance(p.xz,vec2(-606.,98.)));
  vec3 tint=mix(vec3(.61,.84,.73),vec3(1.16,.95,.59),heath);
  tint=mix(tint,vec3(1.18,.53,.27),rust*.85);
  tint=mix(tint,vec3(.68,.58,.53),ash);
  vec3 meadow=grass*tint;
  meadow=mix(meadow,path*vec3(.94,.93,.88),trail);
  vec3 rock=stone*mix(vec3(.61,.78,.91),vec3(.94,.73,.72),ash)*(.74+varied*.33);
  vec3 color=mix(rock,meadow,meadowFactor);
  color=mix(color,sand*vec3(1.19,1.17,1.124),shore);
  color=mix(color,mix(vec3(.8,.884,.91),sand*1.85,.25),snow*(1.-trail*.62));
  color=pow(max(color,vec3(.014)),vec3(2.14));
  color*=mix(1.,.59,damp)*mix(1.,.72,uWet);
  color*=.8+.4*varied;
  float occlusion=vInfo.z;
  if(dst<245.){
    vec3 rx=texture2D(tBasaltN,a).xyz*2.-1.;
    vec3 ry=texture2D(tBasaltN,b).xyz*2.-1.;
    vec3 rz=texture2D(tBasaltN,c).xyz*2.-1.;
    vec3 detail=vec3(0.,rx.y,rx.x)*tri.x+vec3(ry.x,0.,ry.y)*tri.y+vec3(rz.x,rz.y,0.)*tri.z;
    vec2 m=mix(texture2D(tHeathN,ground*.097).rg,texture2D(tTrailN,ground*.184).rg,trail);
    m=mix(m,texture2D(tStrandN,p.xz*.164).rg,shore);
    vec3 bump=mix(detail*1.45,vec3(m.x-.5,0.,m.y-.5)*2.32,meadowFactor);
    n=normalize(n+bump*(1.-smoothstep(70.,245.,dst))*(1.-snow*.61));
  }
  float rough=mix(.82,.47,max(damp,uWet));
  float shade=shadow(p,normalize(vN))*cloudShade(p);
  vec3 ibl=irradiance(p,n,occlusion);
  vec3 sunCol=uSunlight*shade;
  vec3 spec=specular(n,V,rough,vec3(.037))*(.47+.62*damp+.57*uWet);
  vec3 direct=sunCol*(color*.64+spec)*sat(dot(n,uSun));
  vec3 lit=color*ibl+direct;
  lit+=uAmbient*pow(1.-sat(dot(n,V)),5.)*(.009+.055*uWet);
  gl_FragColor=vec4(haze(lit,p),1.);
}
