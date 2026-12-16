uniform sampler2D tScene,tDepth,tBloom;
uniform vec2 px,sunScreen;
uniform float glare,grain,exposure,hit,travel,focus,fade;
uniform vec3 tint;
varying vec2 uv0;
float sat(float x){return clamp(x,0.,1.);}
float luma(vec3 v){return dot(v,vec3(.213,.715,.072));}
float z(float d){return .1/(1.0-d*(1.-.1/6000.));}
vec3 film(vec3 x){
  x=max(vec3(.0),x);
  vec3 a=x*(2.51*x+.03);
  vec3 b=x*(2.43*x+.59)+.14;
  return clamp(a/b,0.,1.);
}
vec3 filtered(vec2 uv){
  // Contrast-local antialiasing in linear light with a subpixel edge search.
  vec3 c=texture2D(tScene,uv).rgb;
  vec3 nw=texture2D(tScene,uv-px*.7).rgb;
  vec3 se=texture2D(tScene,uv+px*.7).rgb;
  vec3 sw=texture2D(tScene,uv+px*vec2(-.7,.7)).rgb;
  vec3 ne=texture2D(tScene,uv+px*vec2(.7,-.7)).rgb;
  vec4 q=vec4(luma(nw),luma(ne),luma(sw),luma(se));
  float lum=luma(c);
  float lo=min(lum,min(min(q.x,q.w),min(q.y,q.z)));
  float hi=max(lum,max(max(q.x,q.w),max(q.y,q.z)));
  if(hi-lo<max(.025,.17*hi))return c;
  vec2 dir=vec2(q.w+q.z-q.x-q.y,q.x+q.z-q.y-q.w);
  vec2 stepUV=clamp(dir/(min(abs(dir.x),abs(dir.y))+.04*dot(q,vec4(1.))+.006),-5.,5.)*px;
  vec3 a=.5*(texture2D(tScene,uv+stepUV*.16).rgb+texture2D(tScene,uv-stepUV*.16).rgb);
  vec3 b=a*.5+.25*(texture2D(tScene,uv+stepUV*.5).rgb+texture2D(tScene,uv-stepUV*.5).rgb);
  float l=luma(b);
  return mix(c,(l<lo || l>hi)?a:b,.78);
}
float obscurance(vec2 uv,float depth,float seed){
  if(depth>176.)return 1.;
  float radius=min(88.,1.22/(depth*px.y));
  float angle=seed*6.283185;
  vec2 dir=vec2(cos(angle),sin(angle));
  float sum=0.;
  for(int i=0;i<5;i++){
    float f=(float(i)+.6)/5.;
    vec2 off=dir*px*(1.5+radius*f*f*.68);
    float a=depth-z(texture2D(tDepth,uv+off).r);
    float b=depth-z(texture2D(tDepth,uv-off).r);
    float h=f*f*.71+depth*.002+.001;
    float occ=a*inversesqrt(h*h+a*a)+b*inversesqrt(h*h+b*b);
    sum+=max(0.,occ-.1)*(1.-smoothstep(1.1,4.,max(abs(a),abs(b))));
    dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  }
  return 1.-min(.48,sum*.084)*(1.-smoothstep(75.,172.,depth));
}
void main(){
  vec2 uv=uv0;
  vec2 center=uv-.5;
  float side=dot(center,center);
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float depth=z(texture2D(tDepth,uv).r);
  vec3 color=filtered(uv);
  vec3 bloom=texture2D(tBloom,uv).rgb;
  float ao=obscurance(uv,depth,noise);
  color*=ao;
  color+=bloom*.23;
  vec2 shaft=sunScreen-uv;
  float da=dot(shaft,shaft);
  if(glare>0.01&&da<.34){
    float light=0.;
    for(int i=0;i<14;i++){
      float f=(float(i)+noise)/14.;
      vec2 ray=uv+shaft*f*.85;
      light+=step(.999985,texture2D(tDepth,ray).r)*(1.-f*.65);
    }
    vec2 e=shaft*vec2(px.y/px.x,1.);
    color+=vec3(1.,.66,.36)*light*glare*.016*exp(-17.*da);
    color+=vec3(.93,.66,.36)*glare*.023*exp(-abs(e.y)*200.)*exp(-abs(e.x)*3.);
  }
  if(travel>.01){
    vec2 motion=center*travel*side*.15;
    float scale=travel*min(1.,side*3.);
    vec3 sum=vec3(0.);
    for(int i=0;i<6;i++)sum+=texture2D(tScene,uv-motion*(float(i)+noise)/6.).rgb;
    color=mix(color,sum/6.,scale*.85);
  }
  // Soft toe, restrained cyan in the lows, and a warm shoulder.
  color*=tint*exposure;
  color*=1.-side*(.87+focus*.60);
  color=film(color);
  float lum=luma(color);
  color=mix(vec3(lum),color,1.054);
  color+=vec3(.0007,.0042,.006)*(1.-smoothstep(.008,.32,lum));
  color=pow(max(vec3(.0),color),vec3(.454545));
  color=mix(vec3(.009,.025,.036),color,.988);
  color+=vec3(.72,.076,.032)*hit*smoothstep(.033,.43,side);
  color+=(noise-.5)*grain;
  gl_FragColor=vec4(color*fade,1.);
}
