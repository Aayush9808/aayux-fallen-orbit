varying vec3 vNormalW,vCol,vCoat,vP,vLocal;
uniform sampler2D tWear;
void main(){
 vec3 p=vP;
 vec3 n=normalize(vNormalW);
 vec3 v=cameraPosition-p;
 float d=length(v);
 v/=max(.00001,d);
 float r=vCoat.x, metal=vCoat.y, glow=vCoat.z;
 vec3 c=vCol;
 // Wear is sampled in object space so chips never slide across an animated surface.
 if(d<95. && glow<.01) {
   vec2 uv=(vLocal.xz*vec2(1.,.78)+vLocal.y*vec2(.32,.88))*.47;
   vec3 wear=texture2D(tWear,uv).rgb;
   float pores=noise2(uv*230.);
   float fade=1.-smoothstep(48.,95.,d);
   float chip=wear.r*fade;
   float patina=(wear.g-.46)*fade;
   float freq=(pores-.5)*fade*(1.-smoothstep(6.,19.,d));
   c=mix(c,vec3(.074,.066,.057),chip*.93);
   c*=1.+patina*.29+freq*.22;
   r=clamp(r+.1*freq+.2*patina-chip*.19,.086,.97);
   if(r>.7&&d<6.){
     float textile=.5+.5*sin(uv.x*1700.)*sin(uv.y*1820.);
     c*=1.+textile*.14;
   }
 }
 float vertical=smoothstep(-.3,.7,n.y);
 float wet=vertical*uWet;
 r*=1.-wet*.36;
 vec3 F0=mix(vec3(.045),c,metal);
 float nl=sat(dot(n,uSun));
 float nv=sat(dot(n,v));
 vec3 R=reflect(-v,n);
 float fresnel=pow(1.-nv,4.);
 float fr=sat((R.y+.19)*1.3);
 vec3 envLight=mix(uAmbient*vec3(.17,.15,.131),uHorizon*1.16,fr);
 if(r<.42){
   vec3 image=exp2(textureLod(tSky,skyUV(R),r*8.).rgb*3.93)-1.;
   envLight=mix(envLight,image*(vec3(.13)+.69*uDay),smoothstep(.0,.24,R.y));
 }
 vec3 spec=specular(n,v,r,F0);
 vec3 diffuse=c*(1.-.76*metal);
 vec3 ibl=irradiance(p,n,.89);
 vec3 col=diffuse*ibl+envLight*mix(F0,vec3(1.),fresnel)*(.98-r*.76);
 col+=(spec+diffuse*.72)*uSunlight*nl*shadow(p,n)*cloudShade(p);
 col+=c*glow*(1.24-.27*uDay);
 col+=vec3(.08,.14,.18)*fresnel*(.24+.52*uDay);
 gl_FragColor=vec4(haze(col,p),1.);
}
