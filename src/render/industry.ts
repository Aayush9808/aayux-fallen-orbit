import * as T from 'three'
import { Kit,C,lit,paint,type Finish } from './kit'
import {PI,TAU,vec,sin,cos,random} from '../core/math'
import type { PropKind } from '../world/physics'

const {chalk,ivory,panel,iron,dark,black,orange,red,teal,visor,edge,amber,cyan,gold,blue,white,warn}=C
const half=PI/2
const slab=paint(0x706e64,.81,.11)
const rubber=paint(0x151b1d,.8,.12)
const alien=paint(0x162730,.24,.83)
const metal=paint(0x537383,.28,.78)
const arc=lit(0x51faff,3.4)
const glass=paint(0x0d495a,.16,.89)
const warm=lit(0xffc979,2)
const fabric=paint(0x977954,.94,.02)
function plinth(k:Kit,w:number,d:number,y=.32){
  k.box(0,y/2-.32,0,w,y+.64,d,slab,.045)
  k.box(0,y,0,w+.05,.081,d+.05,iron,.02)
}
function stacks(k:Kit,x:number,y:number,z:number,w:number,n:number,gap:number,c:Finish){
  for(let i=0;i<n;i++)k.box(x,y+i*gap,z,w,gap*.41,.096,c,0,.18)
}
function chevrons(k:Kit,x:number,y:number,z:number,n:number,c:Finish=gold,step=.16){
  for(let i=0;i<n;i++)k.box(x+(i-(n-1)/2)*step,y,z,step*.54,step*1.56,.012,c,0,0,0,-.41)
}
function tank(k:Kit,x:number,y:number,z:number,r:number,h:number,c:Finish){
  k.cyl(x,y,z,r,h,c,16)
  k.ball(x,y+h*.5,z,r,r*.47,r,c)
  k.ball(x,y-h*.5,z,r,r*.47,r,c)
  for(const s of [-1,1])k.cyl(x,y+s*h*.355,z,r*1.054,h*.074,dark,16)
}
function building(k:Kit,v:number){
  const accent=[orange,teal,red][v]??orange
  plinth(k,9.81,7.39,.52)
  k.box(0,2.91,0,9.45,4.79,6.84,ivory,.43)
  k.box(0,3.39,0,9.72,1.42,7.03,dark,.31)
  k.box(0,3.38,0,9.79,.95,7.09,glass,.27)
  k.box(0,4.67,0,9.81,1.09,7.18,chalk,.26)
  k.box(0,5.22,0,9.31,.265,6.47,panel,.085)
  k.box(-2,5.51,-1,4.063,.54,2.616,dark,.09)
  k.box(2,5.43,-1.6,2.14,.41,1.66,iron,.09)
  k.cyl(2,5.69,-1.68,.683,.202,black)
  k.cyl(2,5.76,-1.68,.43,.14,panel)
  for(let i=0;i<6;i++)k.box(-3.71+i*.646,5.807,-1,.4,.116,2.38,iron)
  for(const s of [-1,1]){
    k.box(s*4.81,1.608,0,.264,2.019,6.3,accent,.074)
    k.box(s*4.85,2.483,0,.282,.098,6.1,chalk)
    for(let j=-2;j<=2;j++){
      k.box(s*4.912,3.417,j*1.395,.17,1.56,.13,dark)
      k.box(s*4.935,1.5,j*1.395,.155,1.95,.16,iron)
    }
    for(const t of [-1,1]){
      const x=s*4.396,z=t*3.269
      k.box(x,2.7,z,.75,5.5,.747,dark,.18)
      k.box(x,3.051,t*3.613,.481,4.1,.321,panel,.081)
      k.box(x,3.05,t*3.771,.198,3.61,.083,accent)
      k.box(x,4.751,t*3.829,.318,.19,.08,white)
      k.box(x,.48,z,1.06,1.31,1.057,iron,.16)
      k.box(s*2.26,1.441,t*3.48,3.099,1.61,.11,accent,.054)
      for(let j=0;j<3;j++){
        k.box(s*(j+.95),3.34,t*3.55,.094,1.42,.114,dark)
        k.box(s*(j+1.18),4.31,t*3.59,.82,.082,.08,warm)
      }
    }
    k.box(s*2.86,1.619,3.635,1.8,.96,.237,panel,.06)
    stacks(k,s*2.86,1.29,3.79,1.36,6,.12,dark)
    k.cable([vec(s*4.77,4.073,2.74),vec(s*5.13,2.1,2.35),vec(s*5.24,.09,1.89)],.047,black)
  }
  k.box(0,1.76,3.6,2.786,3.52,.57,dark,.254)
  for(const s of [-1,1]){
    k.box(s*.56,1.67,3.91,1.08,2.957,.092,panel,.044)
    k.box(s*.56,2.26,3.978,.68,.66,.067,glass,.032)
    k.box(s*.81,.993,4,.106,.99,.046,iron)
    k.box(s*1.26,2.07,3.916,.066,1.636,.038,warm)
  }
  k.box(0,3.669,3.951,3.46,.195,1.491,accent,.067,-.118)
  k.box(0,3.499,3.987,1.451,.115,.226,white)
  k.box(0,.104,4.02,2.817,.193,.868,iron,.027)
  k.box(0,4.8,3.609,2.406,.286,.071,accent)
  chevrons(k,0,4.79,3.659,4,chalk)
  k.cyl(-3.77,6.48,1.8,.045,2.976,iron,7)
  k.cyl(-3.77,7.922,1.8,.074,.235,warn)
}
function pod(k:Kit){
  k.cyl(0,.252,0,1.775,.605,dark,10,0,0,0,1.384)
  k.cyl(0,.635,0,1.431,.296,orange,10)
  k.cyl(0,1.969,0,1.41,2.54,ivory,10,0,0,0,1.274)
  k.cyl(0,3.04,0,1.336,.99,orange,10,0,0,0,1.088)
  k.cyl(0,3.558,0,1.1,.276,dark,10)
  k.cyl(0,3.835,0,.949,.311,panel,10,0,0,0,.652)
  k.cyl(0,4.07,0,.538,.268,iron,14)
  k.cyl(0,4.189,0,.359,.142,black,14)
  for(let i=0;i<8;i++){
    const a=i*PI*.25,x=sin(a),z=cos(a)
    k.box(x*1.286,1.982,z*1.286,.224,3.242,.287,dark,.08,-.112,a)
    k.box(x*1.47,1.103,z*1.47,.523,.569,.19,panel,.047,-.09,a)
    k.box(x*1.49,1.568,z*1.49,.157,.312,.066,orange,0,0,a)
    if(i%2){
      k.beam(vec(x*1.24,2.17,z*1.24),vec(x*2.38,.012,z*2.38),.138,iron)
      k.beam(vec(x*1.891,1,z*1.891),vec(x*2.38,.012,z*2.38),.167,orange)
      k.cyl(x*2.38,-.013,z*2.38,.423,.231,dark,7)
    }
    k.box(x*1.216,3.243,z*1.216,.412,.095,.212,warn,0,0,a)
  }
  k.box(0,1.904,1.324,1.731,2.547,.487,dark,.239,-.057)
  k.box(0,1.96,1.48,1.41,2.267,.234,iron,.105,-.057)
  k.box(0,1.97,1.627,1.246,2.011,.17,black,.085,-.057)
  k.box(0,1.623,1.714,1.176,1.331,.056,red,.022,-.057)
  k.box(0,2.582,1.683,.902,.438,.096,visor,.041,-.057)
  k.box(0,1.713,1.804,.671,.054,.111,iron)
  k.box(0,3.148,1.521,.812,.08,.205,warn)
  chevrons(k,0,1.179,1.818,5,chalk)
}
function mast(k:Kit){
  k.cyl(0,.41,0,2.206,1.151,slab,8)
  k.cyl(0,3.98,0,1.184,7.25,iron,8,0,0,0,.851)
  k.cyl(0,11.08,0,.74,14.51,ivory,9,0,0,0,.447)
  for(let i=0;i<4;i++){
    const a=i*half+PI*.25
    const a1=vec(sin(a)*1.926,.411,cos(a)*1.926),b1=vec(sin(a)*.72,19.3,cos(a)*.72)
    k.beam(a1,b1,.148,dark)
    k.box(sin(a)*.986,16.786,cos(a)*.986,.561,4.888,.7,orange,0,0,a)
    k.box(sin(a)*1.37,16.884,cos(a)*1.37,.237,2.33,.23,cyan,0,0,a)
    const a2=vec(sin(a+half)*1.926,.411,cos(a+half)*1.926),b2=vec(sin(a+half)*.72,19.3,cos(a+half)*.72)
    for(let j=0;j<8;j++){
      const s=a1.clone().lerp(b1,j/8),e=a2.clone().lerp(b2,(j+1)/8)
      k.beam(s,e,.069,panel,4)
      k.beam(s,a2.clone().lerp(b2,j/8),.07,iron)
    }
  }
  k.cyl(0,18.851,0,1.72,.36,iron,12)
  k.cyl(0,19.121,0,.98,.232,amber,12)
  k.cyl(0,22.02,0,.186,6.516,dark)
  k.cyl(0,24.94,0,.233,.716,warn)
  k.box(.98,20.09,0,2.95,.21,.28,panel)
  k.cyl(2.378,20.061,0,.134,4.38,ivory)
  k.cyl(2.378,22.206,0,.161,.244,warn)
}
function storage(k:Kit,freight:boolean){
  const w=freight?5.21:1.349,h=freight?2.55:1.218,d=freight?2.47:1.176
  const n=freight?12:4
  k.box(0,h/2,0,w-.065,h-.085,d-.066,iron,.085)
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      k.box(s*(w*.5-.085),h*.5,t*(d*.5-.076),.156,h,.15,dark,.022)
      k.box(0,(h-.143)*.5*(s+1)+.072,t*(d*.5-.063),w,.147,.178,dark)
      k.box(s*(w*.5-.07),t>0?h-.089:.089,0,.148,.2,d,orange)
    }
    k.box(s*(w*.5-.041),h/2,0,.124,h-.32,d-.27,freight?panel:gold)
    k.box(0,h*.5,s*(d*.5-.035),w-.36,h-.35,.049,freight?teal:orange)
    for(let i=0;i<n;i++){
      const x=(i-(n-1)/2)*w/(n+.62)
      k.box(x,h*.5,s*d*.5,freight?.122:.063,h-.235,.059,freight?panel:ivory)
    }
    k.box(s*w*.246,h-.016,0,.11,.13,d,dark)
    k.box(s*w*.246,h+.04,0,.116,.041,d*.67,freight?panel:gold)
  }
  k.box(0,h*.5,d*.5+.041,.622,.297,.06,dark,.024)
  k.box(0,h*.524,d*.5+.082,.313,.057,.035,amber)
  chevrons(k,0,h*.44,d*.5+.08,5,chalk,.065)
}
function terminal(k:Kit,v:number){
  const accent=[orange,teal,red][v]??orange
  plinth(k,1.174,.878,.115)
  k.box(0,.763,0,.934,1.236,.636,iron,.084)
  k.box(0,.789,.339,.776,.973,.128,dark,.057)
  k.box(0,1.399,0,1.224,.893,.719,accent,.132)
  k.box(0,1.47,.392,1.094,.727,.225,dark,.085,-.116)
  k.box(0,1.479,.499,.915,.546,.064,glass,.031,-.116)
  k.box(0,1.361,.56,.66,.022,.022,cyan)
  k.box(-.24,1.423,.549,.19,.022,.022,cyan)
  k.box(0,1.608,.534,.211,.032,.038,cyan,0,0,0,.718)
  k.box(.153,1.608,.534,.211,.032,.038,cyan,0,0,0,-.718)
  k.box(0,1.08,.493,1.01,.136,.387,panel,.028,.19)
  for(let j=0;j<7;j++)k.box(-.31+j*.104,1.147,.584,.07,.041,.103,j===6?amber:dark,0,.19)
  for(const s of [-1,1]){
    k.box(s*.466,.58,.123,.147,.85,.439,accent,.033)
    k.box(s*.467,.73,.352,.08,.448,.027,white)
  }
  stacks(k,0,.333,.409,.56,6,.071,iron)
  k.cyl(.424,1.962,-.199,.024,.622,dark,8)
  k.cyl(.424,2.291,-.199,.044,.093,cyan,8)
}
export function rotor(){
  const k=new Kit()
  k.cyl(0,0,0,2.562,3.704,ivory,22,half,0,0,1.84)
  k.cyl(0,0,1.99,1.901,.265,orange,22,half)
  k.cyl(0,0,2.344,1.798,.717,dark,22,half,0,0,.831)
  k.cyl(0,0,2.716,.769,.134,cyan,15,half)
  for(let i=0;i<3;i++){
    const a=i*TAU/3
    k.plate(0,0,0,[[-.89,1.54],[-1.732,3.468],[-3.52,15],[-3.85,26.39],[-3.73,28.56],[-2.876,28.61],
      [.297,17.8],[1.274,6.2],[.963,1.73]],.515,chalk,.12,0,0,a)
    k.plate(0,0,0,[[-3.73,24],[-3.83,27.3],[-2.4,27.3],[-1.565,24]],.618,orange,.097,0,0,a)
    k.box(-27*sin(a)-3*cos(a),27*cos(a)-3*sin(a),.392,1.62,.356,.164,warn,0,0,0,a)
  }
  return k
}
export function dishHead(){
  const k=new Kit()
  k.cyl(0,0,0,6.52,2.441,dark,28,0,0,0,10.9)
  k.cyl(0,1.3,0,10.94,.381,ivory,28,0,0,0,11.679)
  // A shallow parabolic bowl with radial support ribs.
  for(let i=0;i<7;i++)k.cyl(0,1.64+i*.22,0,2+i*1.516,.232,plateTone(i),28,0,0,0,2.6+i*1.51)
  for(let j=0;j<8;j++){
    const a=j*PI/4
    k.beam(vec(11.47*sin(a),2.68,11.47*cos(a)),vec(),.184,iron)
    if(j%2===0)k.beam(vec(9.413*sin(a),2.72,9.413*cos(a)),vec(0,10,0),.127,iron)
  }
  k.ring(0,3,0,11.568,.253,ivory,half)
  k.cyl(0,10,0,1.068,2.38,orange)
  k.cyl(0,11.173,0,.66,.589,cyan)
  return k
}
const plateTone=(i:number)=>i%3?ivory:panel
export function structure(kind:PropKind,v=0){
  const k=new Kit()
  switch(kind){
    case 'hut':building(k,v);break
    case 'pod':pod(k);break
    case 'mast':mast(k);break
    case 'cargo':case 'crate':storage(k,kind==='cargo');break
    case 'terminal':terminal(k,v);break
    case 'cell':
      k.cyl(0,.817,0,.424,1.59,dark,12)
      k.cyl(0,.8,0,.447,1.132,red,12)
      k.cyl(0,1.452,0,.483,.143,warn,12)
      k.cyl(0,.224,0,.483,.144,warn,12)
      k.cyl(0,1.66,0,.291,.12,iron)
      for(let j=0;j<4;j++){
        const a=j*half
        k.box(.436*sin(a),.85,.436*cos(a),.254,.662,.046,amber,.017,0,a)
      }
      break
    case 'wall':
      k.box(0,.158,0,4.007,.538,.814,slab,.106)
      k.box(0,.878,0,4.104,1.102,.56,iron,.126)
      k.box(0,1.178,0,4.107,.469,.605,ivory,.099)
      k.box(0,1.176,0,4.124,.123,.629,orange)
      for(const s of [-1,1]){
        k.box(s*1.682,.694,0,.42,1.563,.749,dark,.122)
        k.box(s*1.68,1.249,0,.224,.16,.76,amber)
        k.box(0,.671,s*.293,2.66,.447,.052,dark)
        chevrons(k,0,.68,s*.326,12,gold)
      }
      break
    case 'sign':
    case 'lamp':{
      const small=kind==='sign',h=small?2.456:4.287
      k.cyl(0,.16,0,.229,.604,dark)
      k.cyl(0,h/2,0,.076,h,ivory,9)
      k.cyl(0,h*.46,0,.093,h*.33,orange,8)
      k.cyl(0,h,0,.104,.481,small?amber:cyan)
      if(small){
        k.box(0,1.988,.113,1.072,.426,.11,dark,.043)
        k.box(0,1.99,.18,.966,.315,.048,orange)
        for(const s of [-1,1])k.box(s*.096,1.987,.212,.281,.052,.015,white,0,0,0,-s*.695)
        k.box(0,1.501,.095,.883,.351,.109,ivory,.026)
        k.box(0,1.505,.163,.73,.039,.016,dark)
      }else{
        k.box(0,4.061,.051,.467,.562,.31,dark,.052,-.296)
        k.box(0,4.013,.224,.37,.357,.06,white,.017,-.296)
        k.box(0,.626,0,.174,.57,.176,dark)
      }break
    }
    case 'fan':
      k.cyl(0,1,0,3.549,3.69,slab,16)
      k.cyl(0,29.5,0,2.498,54.765,chalk,18,0,0,0,1.138)
      k.cyl(0,8.832,0,2.427,5.182,orange,18,0,0,0,2.318)
      k.cyl(0,5.172,0,2.52,.741,dark,18)
      k.cyl(0,53.69,0,1.353,.787,red,18)
      k.box(0,57,0,4.04,4.778,9.31,ivory,.583)
      k.box(0,57,-2.71,4.276,4.821,3.322,orange,.447)
      k.box(0,59.4,-1.316,3.01,.58,3.77,dark,.18)
      k.cyl(0,59.99,-2,.155,.793,warn)
      k.box(0,3.21,2.42,1.733,3.798,.388,dark,.139)
      break
    case 'dish':
      k.cyl(0,2,0,6.413,5.341,slab,16)
      k.cyl(0,8,0,4.178,11.4,panel,14,0,0,0,3.33)
      k.cyl(0,8.725,0,4.039,2.669,orange,14)
      k.cyl(0,12.582,0,5.023,1.119,dark,16)
      k.cyl(0,13.279,0,4.89,.289,cyan,16)
      for(const s of [-1,1])k.box(s*3.45,15.146,0,1.561,6.185,4.22,ivory,.385)
      k.cyl(0,17.52,0,1.63,9.825,dark,12,0,0,half)
      break
    case 'gate':
      plinth(k,3.36,2.9,.287)
      k.box(0,4.46,0,2.274,8.787,2.23,dark,.52)
      k.box(0,5.765,0,2.642,5.98,2.43,ivory,.296)
      k.box(.345,8.876,0,3.274,1.614,2.535,orange,.277)
      k.box(1.011,5.572,0,.896,5.916,1.221,iron,.144)
      k.box(1.489,5.415,0,.064,4.052,.326,cyan)
      k.box(0,6.075,1.22,.884,4.312,.286,dark,.123)
      k.box(0,6.137,1.391,.417,3.612,.164,orange,.05)
      k.box(2.864,9.116,0,4.676,.328,.76,dark)
      k.box(3.353,9.109,.363,3.053,.149,.165,amber)
      k.cyl(-.769,10.165,0,.067,2.274,iron)
      k.cyl(-.769,11.329,0,.098,.152,warn)
      break
    case 'tent':
      k.plate(0,0,0,[[-3,-.234],[-2.69,1.655],[-1.804,2.788],[1.804,2.788],[2.69,1.655],[3,-.234]],5.29,fabric,.118)
      for(const s of [-1,1]){
        k.box(0,1.194,s*2.777,2.733,2.598,.138,dark,.066)
        k.box(0,1.296,s*2.857,2.381,2.238,.071,orange,.033)
        k.box(0,1.956,s*2.919,1.732,.551,.069,visor,.034)
        for(let i=-2;i<=2;i++)k.beam(vec(s*3.176,-.123,i*1.316),vec(s*1.824,2.89,i*1.316),.098,iron)
      }
      k.box(0,2.96,0,3.988,.199,5.709,ivory)
      break
    case 'pad':
      k.cyl(0,-.112,0,2.269,.439,iron,24)
      k.cyl(0,.106,0,1.845,.058,dark,24)
      k.ring(0,.11,0,1.89,.043,cyan,half)
      for(let i=0;i<12;i++)k.box(2.1*sin(i*PI/6),.135,2.1*cos(i*PI/6),.33,.025,.14,orange,0,0,i*PI/6)
      break
    case 'brazier':
      k.cyl(0,.289,0,.512,.72,dark,10)
      k.cyl(0,.646,0,.499,.115,amber)
      k.ring(0,.629,0,.528,.058,panel,half)
      break
    case 'drill':
      k.cyl(0,.85,0,5.379,2.1,dark,14)
      k.cyl(0,6.331,0,3.66,11.142,iron,14)
      k.cyl(0,11.773,0,4.51,3.367,red,14)
      k.cyl(0,13.845,0,4.013,1.249,dark,14)
      k.cyl(0,14.493,0,3.64,.291,warn,14)
      for(let i=0;i<6;i++){
        const x=3.44*sin(i*PI/3),z=3.44*cos(i*PI/3)
        tank(k,x,7,z,.957,10.283,panel)
        k.cyl(x,15,z,.673,6.987,dark)
        k.cyl(x,18.334,z,.785,.582,iron)
        k.cyl(x,18.65,z,.63,.205,warn)
      }
      break
    case 'core':case 'pylon':case 'relay':case 'conduit':{
      const core=kind==='core', pylon=kind==='pylon',relay=kind==='relay'
      const h=core?4.64:pylon?12.677:relay?5.713:3.178
      const r=core?1.497:pylon?1.238:1
      const accent=core?warn:pylon?amber:relay?cyan:C.purple
      k.cyl(0,.33,0,r*1.141,1.18,dark,8)
      k.cyl(0,h*.456,0,r*.74,h*.722,accent,12)
      for(let i=0;i<4;i++){
        const a=i*half+PI/4,x=sin(a)*r,z=cos(a)*r
        k.box(x*.857,h*.516,z*.857,r*.609,h*.86,r*.322,core?red:panel,.082,0,a)
        k.box(x*.982,h*.517,z*.982,r*.304,h*.613,r*.178,dark,0,0,a)
        k.box(x*1.094,h*.531,z*1.094,r*.088,h*.499,r*.052,accent,0,0,a)
      }
      for(let i=0;i<4;i++)k.cyl(0,h*(.25+i*.157),0,r*.911,.172,iron,12)
      k.cyl(0,h*.881,0,r*1.091,h*.143,iron,12)
      k.cyl(0,h*.981,0,r*.818,h*.089,core?red:ivory,12)
      k.cyl(0,h*1.031,0,r*.566,.131,accent)
      if(relay){
        for(const s of [-1,1]){
          k.cyl(s*.39,h+.389,0,.05,1.556+s*.779,dark,6)
          k.box(s*.39,h+1.112+s*.39,0,.092,.229,.092,warn)
        }
      }break
    }
    case 'obelisk':case 'spire':{
      const s=kind==='spire'?.381:1
      k.cyl(0,3*s,0,3.51*s,9*s,alien,6,0,0,0,2.714*s)
      for(let i=0;i<4;i++){
        const a=i*half,x=1.544*s*sin(a),z=1.544*s*cos(a)
        k.box(x,17*s,z,2.762*s,34.98*s,1.871*s,metal,.23*s,0,a)
        k.box(x*1.46,20*s,z*1.46,.431*s,31*s,.53*s,alien,0,0,a)
        k.box(x*1.687,22.88*s,z*1.687,.117*s,23.712*s,.111*s,arc,0,0,a)
        k.box(x*1.18,3*s,z*1.18,1.667*s,17*s,2.311*s,alien,.21*s,.12,a)
      }
      k.cyl(0,35*s,0,2.198*s,8.491*s,alien,4,0,PI/4,0,.007)
      k.cyl(0,12*s,0,2.981*s,.358*s,arc,8)
      break
    }
    case 'vessel':
      // A grounded inter-island ferry.
      k.box(0,2.37,0,14.707,8.437,49.123,dark,2.21)
      k.box(0,5.384,-2.282,13.48,6.71,41.118,ivory,2.904)
      k.box(0,7.878,-5,10.161,6.252,11.911,iron,1.514)
      k.box(0,9.298,-5.534,10.645,1.918,11.568,visor,.519)
      for(const s of [-1,1]){
        for(let j=0;j<9;j++)k.box(s*7.023,3.76,j*4.85-19.97,1.493,5.386,3.818,j%3?panel:orange,.411)
        k.cyl(s*4.021,3.907,23.038,3.496,6.277,iron,14,half)
        k.cyl(s*4.021,3.907,26.119,2.681,.667,black,14,half)
        k.ring(s*4.021,3.907,26.36,2.279,.117,warn)
        k.box(s*6.893,6.05,0,1.811,.415,37.949,dark)
        k.box(s*7.933,6.155,-2,.522,.312,12.161,amber)
      }
      break
    case 'tether':
      plinth(k,1.26,1.18,.169)
      k.box(0,1.264,0,1.089,2.269,.725,dark,.18)
      k.box(0,1.679,.063,.789,1.929,.707,ivory,.127)
      k.ring(0,1.687,.435,.339,.044,cyan)
      k.ball(0,1.689,.471,.16,.16,.09,cyan)
      for(const s of [-1,1])k.box(s*.53,1.228,0,.134,2.432,.586,teal,.033,0,0,-s*.054)
      break
    case 'echo':
      k.box(0,.406,0,.354,.948,.322,black,.108)
      k.box(0,.71,0,.438,.591,.345,gold,.093)
      k.box(0,.748,.162,.336,.297,.101,dark,.04)
      k.box(0,.759,.236,.193,.066,.044,cyan)
      k.ring(0,1.32,0,.246,.021,amber)
      k.ball(0,1.32,0,.074,.074,.074,white)
      break
    case 'cache':
      k.box(0,.421,0,1.453,.898,.963,dark,.121)
      k.box(0,.676,0,1.503,.357,.998,teal,.089)
      k.box(0,.55,.521,1.268,.075,.041,cyan)
      for(const s of [-1,1])k.box(s*.51,.458,0,.129,.948,1.051,ivory,.054)
      break
    case 'shard':{
      const rng=random(717)
      for(let i=0;i<9;i++){
        const a=i*TAU/9,h=i?1.89*rng()+.39:2.41,x=i?cos(a)*.54:0,z=i?sin(a)*.54:0
        k.cyl(x,h*.42,z,.241,h,metal,5,.25*z,a,-.35*x,.134)
        k.cyl(x,h*.774,z,.184,h*.339,lit(0x61e7e4,1.51),5,.21*z,a,-.35*x,.003)
      }break
    }
    case 'drone':
      k.ball(0,.296,0,.576,.357,.668,chalk,12)
      k.box(0,.358,.384,.759,.341,.654,dark,.104)
      k.box(0,.342,.706,.485,.134,.06,warn)
      k.box(0,.682,0,.72,.197,.38,orange,.059)
      for(const s of [-1,1])k.box(s*.519,.35,0,.291,.52,.774,panel,.081)
      break
  }
  return k
}
