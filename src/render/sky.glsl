varying vec3 vD;
void main(){
  vec3 d=normalize(vD);
  float sun=sat(dot(d,uSun));
  float alt=max(0.,d.y);
  vec2 uv=skyUV(d);
  vec2 flow=d.xz/max(.15,alt)*3.+vec2(-uClock*.015,uClock*.003);
  vec2 drift=(textureLod(tNoise,flow/256.,0.).rg-.5)*vec2(.003,.009);
  vec2 move=vec2(.008*sin(uClock*.016),.005*sin(uClock*.019));
  vec3 sky=exp2(texture2D(tSky,uv+drift+move).rgb*3.923)-1.;
  vec3 cloud=exp2(texture2D(tClouds,uv+vec2(.125-uClock*.00073,0.)-drift).rgb*3.923)-1.;
  // Divide skylight into the blue atmosphere and highlights of backlit vapour.
  vec3 tone=mix(vec3(.23,.64,1.04),vec3(.68,.85,1.),smoothstep(.6,1.25,sky.r));
  vec3 color=pow(max(sky,vec3(.002)),vec3(1.22))*tone*.54;
  float cv=smoothstep(-.25,.36,sky.r-sky.b*.73);
  float g=pow(sun,4.);
  vec3 amber=vec3(1.24,.78,.43);
  color=mix(color,color*amber+vec3(.14,.062,.02),g*uDusk);
  color+=uDusk*cv*vec3(.3,.126,.048);
  // A warm cloud rim sits above a cool cloud base at low solar angles.
  float edge=pow(sun,18.);
  vec3 cool=mix(vec3(.15,.37,.52),vec3(.69,.77,.82),cv);
  vec3 fire=vec3(1.42,.693,.31)*(.92+pow(sun,46.)*.35);
  vec3 morning=pow(max(color,vec3(.0)),vec3(.89))*mix(cool,fire,sat(.17*g+.91*edge));
  morning=morning/(1.+morning*vec3(.24,.46,.77));
  color=mix(color,morning,sat(uDusk*1.51));
  color*=mix(vec3(.014,.049,.084),vec3(1),uDay);
  // Moving layered aurora and a star field.
  float night=1.-uDay;
  vec2 starCoord=d.xy/(abs(d.z)+.4)*630.;
  float star=hash(floor(starCoord));
  vec2 q=fract(starCoord)-.5;
  float aurora=smoothstep(.55,.82,turbulence(vec2(uv.x*75.,uv.y*1.96+uClock*.021)));
  color+=night*(.1+aurora)*vec3(.02,.38,.3)*smoothstep(.01,.29,alt);
  color+=night*step(.998,star)*exp(-dot(q,q)*14.)*2.4;
  // The banded outer planet Nacre and its smaller companion.
  vec3 moon=normalize(vec3(-.64,.36,-.90));
  vec3 rm=d-moon;
  float radius=.179;
  float r=length(rm);
  vec3 surf=normalize(rm/radius-moon*sqrt(max(.0,1.-sq(r/radius))));
  float stripe=surf.y+.32*surf.x;
  float bands=turbulence(vec2(surf.x*2.,stripe*28.))+noise2(vec2(surf.x*10.,stripe*178.))*.17;
  float phase=sat(dot(surf,normalize(vec3(.88,.34,.1)))+.04);
  vec3 planet=mix(vec3(.35,.27,.26),vec3(1.44,1.26,.96),bands)*(.09+phase)*(.56+.39*uDay);
  planet+=vec3(.52,.83,1.)*pow(sat(r/radius),16.)*(.08+phase)*.61;
  float planetVis=(1.-smoothstep(radius-.00065,radius+.00065,r))*(1.-.75*cv);
  color=mix(color,color*.76+planet,planetVis);
  float saturn=length(d-normalize(vec3(-.93,.22,-.83)));
  color+=vec3(.64,.58,.49)*(1.-smoothstep(.025,.027,saturn))*(1.-.8*cv)*.72;
  color=mix(color,pow(max(.001,cloud.b),1.35)*mix(vec3(.042,.082,.14),vec3(.32,.43,.53),uDay),uStorm*.95);
  color+=uFlash*vec3(.55,.87,1.34)*cloud.r;
  float glow=pow(sun,38.)*.012+pow(sun,314.)*.111+pow(sun,2100.)*1.27;
  vec3 horizon=mix(airColor(d)*1.16,uHorizon,.27+.57*g);
  color=mix(horizon,color,smoothstep(-.016,.113,alt));
  color+=uSunlight*glow*mix(vec3(1.),vec3(1.,.77,.51),uDusk);
  color+=uSunlight*(1.-smoothstep(.019,.0205,length(d-uSun)))*11.;
  gl_FragColor=vec4(color,1.);
}
