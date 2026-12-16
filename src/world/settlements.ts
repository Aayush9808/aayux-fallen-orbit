import minerals from './minerals.json'
import { PI, TAU, cos, sin, random, dist, min, max, sq, vec, d2, type V3 } from '../core/math'
import { site, SITES, TOWERS, type SiteId } from './atlas'
import type { Physics,PropKind } from './physics'
export const BLACK_BOXES: [number,number][]=[
  [-63,551],[-507,701],[-597,146],[414,-437],[553,152],[-188,28],[-668,-534],[800,-218],[-145,-816]
]
export const WAYSTATIONS: [SiteId,number,number][]=[
  ['haven',19,488],['choir',-606,106],['kiln',556,143],['lens',365,-450],
  ['crown',-100,-729],['race',292,602],['watch',-491,701],['garden',-681,-543],['spire',798,-239],['wreck',-166,2]
]
export const CORES=[[572,102],[621,137],[601,163]]
export const LOGS=[
  {title:'Nine contrails',author:'Flight recorder • Drop Nine',text:'The other eight burn blue on the way down. Mine is the only trail I can’t see. I make a deal with the ocean. Put me near the others. I’ll take any landing you give me.'},
  {title:'Two cups',author:'Solace Point • Nila',text:'Every morning I leave a cup of coffee on the lower railing. Yesterday a glider folded up its wings, hung there upside down and drank the lot. I’ll have to bring two.'},
  {title:'A tuning fork',author:'West array • Arun',text:'When I killed the blades I could still hear the bass note. Put my ear to the sand. The whole beach was singing back.'},
  {title:'The signal delay',author:'Frostline • Dr. Vale',text:'We timed the echo. It came back seven seconds before we sent it. Taro laughed so hard we missed the second one.'},
  {title:'Shift change',author:'Cinder Works • Unsent',text:'You would love this place at night. The stones light up between your footprints, just for a second. I keep turning around to check that I was really here.'},
  {title:'The Ardent',author:'Bridge recorder • Iona',text:'The captain ordered us to leave the cargo. The cargo was twelve thousand sleeping people. I cut the channel, turned our ship into a brake, and hoped I was a better pilot than I was an officer.'},
  {title:'The listening trees',author:'Vesper Grove • Kite',text:'The red structures have no roots. At high tide, I watched one lift a branch and lay it along the spine of a passing glider. They touched for six minutes.'},
  {title:'Home frequency',author:'Needle Bay • Maintenance',text:'There’s a spare carrier hidden under the tower’s emergency band. We used it to play music to the pods on quiet shifts. If someone is still listening, the next song’s for you.'},
  {title:'After us',author:'The Crown • Fragment 01',text:'To whoever inherits our sky. We built this ring to hear the ocean. We taught it too well. Let the water go quiet when it asks to sleep.'}
]
export const SURVEYS=[[-493,679],[-689,-540],[815,-260]]
export const ROSTER=[
  {id:'iona',name:'Iona Vale',role:'Flight engineer',x:30,z:500,style:1},
  {id:'arun',name:'Arun Rao',role:'Array keeper',x:-597,z:100,style:2},
  {id:'nila',name:'Nila Sen',role:'Field biologist',x:21,z:477,style:3},
  {id:'jett',name:'Jett Park',role:'Courier',x:284,z:595,style:2},
  {id:'reed',name:'Reed Moss',role:'Salvager',x:-181,z:14,style:1},
  {id:'lin',name:'Lin Tan',role:'Field medic',x:46,z:486,style:3},
] as const
export type PersonId=typeof ROSTER[number]['id']
export function populate(world:Physics) {
  const add=world.add.bind(world),land=world.land
  // The crash and the inhabited shore
  add('pod',1,683,.53,1.13,'crash')
  add('cargo',-3.5,679,.068,.76)
  add('sign',5.25,675,-.46,1.12,'trailhead')
  add('crate',12.1,674,-.28,1.03)
  add('lamp',14.8,671,-.13)
  add('crate',13.8,674,-.17,.94)
  add('shard',16,664,1,1.28)
  add('lamp',-1,645,.12,.89)
  add('wall',-1,632,-.31)
  add('wall',9,630,.41)
  add('terminal',4,627,0,1,'distress')
  add('relay',.8,625,-.47,1.24,'first-aerial')
  add('pod',-3.4,622,.83,.92,'drop9')
  add('crate',8,628,.14)
  add('crate',9.8,627,1.37)
  add('cell',-1,619,0)
  add('cargo',13,601,.44,.84)
  add('wall',4,594,-.12)
  add('wall',14,593,-.72)
  add('cell',9,582)
  add('crate',16,587)
  add('crate',-8,569,-.4)
  add('shard',6,564,.18)
  add('sign',15,532,-.34)
  for(const side of [-1,1]){
    add('gate',30+side*6,513,side<0?0:PI,1,'haven-gate-'+side)
    add('wall',30+side*10,514)
    add('wall',30+side*14.2,514)
    add('lamp',30+side*4,502)
    add('lamp',30+side*5.4,466)
    add('brazier',30+side*7.6,496)
    add('cargo',30+side*21.7,506,side*.126)
    add('hut',30+side*21,486,-side*PI*.5,1,'res-'+side)
    add('hut',30+side*20,470,-side*PI*.5,1.12,'bay-'+side,1)
    add('tent',30+side*15,498,-side*1.45)
    add('sign',30+side*3.8,451,-side*.7,.91)
  }
  add('mast',7,480,.08,1.28)
  add('mast',53,476,-.12,.84)
  add('pad',30,488,0,1.52,'pad-haven')
  add('terminal',34,501,-.47,1,'workshop',2)
  add('cargo',9.1,498,0,.84)
  add('crate',42,494,1.63)
  add('crate',43,492,-.17,.84)
  add('cache',12,478,-.18,1,'gift')
  add('relay',56,496,.17)
  add('tent',46,458,2.73,1.19)
  // The Wind Choir
  add('hut',-613,83,.09,1.07)
  add('hut',-580,96,-1.57,.86,'west-hut',1)
  add('relay',-588,106)
  add('terminal',-596,96,0,1,'choir')
  add('mast',-596,77)
  add('cargo',-615,93,PI/2)
  add('lamp',-603,99)
  for(let i=0;i<3;i++){
    const [x,z]=TOWERS[i]
    add('fan',x,z-4,.31+i*.18,1,'fan-'+i)
    add('terminal',x,z+2,0,1,'wind-'+i,1)
    add('crate',x+4,z,1.12)
    add('wall',x-5,z+4,.45)
    add('lamp',x-3,z-1)
    add('cell',x+7,z-5)
  }
  // Industrial cores are physically separate targets.
  add('drill',594,119,0,1.35)
  add('terminal',594,132,0,1,'kiln',2)
  add('hut',627,113,-PI*.5,1.36,'kiln-bay',2)
  add('hut',571,158,.5,1,'kiln-yard',2)
  add('mast',612,93,.04,1.82)
  add('mast',577,138,0,.67)
  for(let i=0;i<3;i++){
    const [x,z]=CORES[i]
    add('core',x,z,0,1,'core-'+i)
    add('pylon',x+5,z-5,0,.86)
    add('cell',x-3,z+1)
    add('cell',x-4,z-.47)
    add('crate',x+4,z+3,.24)
    add('wall',x-2,z+7,-.41)
  }
  for(let i=0;i<8;i++){
    const x=594+cos(i*.785)*16,z=132+sin(i*.785)*16
    add(i%2?'wall':'cargo',x,z,-i*.785+PI/2,1.07)
  }
  // Frostline
  add('dish',397,-493,-.34,1.34)
  add('terminal',395,-470,0,1,'lens',1)
  add('relay',386,-480,0,1.12)
  add('hut',425,-479,-PI/2,1.18)
  add('mast',361,-487,-.4,1.47)
  add('hut',366,-461,PI/2,.98)
  for(let j=0;j<7;j++){
    const a=j*TAU/7+.12,x=395+sin(a)*22,z=-470+cos(a)*22
    if(j!==3)add('wall',x,z,a)
    add('crate',x+2,z+3,a)
    if(j%2===0)add('cell',x+5,z+3,a)
    else add('lamp',x-5,z-4)
  }
  // The Crown
  add('terminal',-112,-811,0,1.29,'crown',2)
  add('pad',-112,-782,0,3.2,'heart-pad')
  for(let i=0;i<12;i++){
    const a=i*TAU/12+.29,x=-112+sin(a)*52,z=-782+cos(a)*52
    add('obelisk',x,z,a,.7+.37*sin(a)*sin(a))
    add('pylon',x-sin(a)*7,z-cos(a)*7,a,.78)
    if(i%2===1){
      add('cell',x-sin(a)*17,z-cos(a)*17)
      add('wall',x-sin(a)*26,z-cos(a)*26,a)
    }else add('crate',x-sin(a)*24,z-cos(a)*24,a)
  }
  // Side routes
  add('tent',-697,-547,.117)
  add('obelisk',-712,-537,1.13,.83)
  add('drone',-690,-528,1,1.6,'medevac')
  add('vessel',-195,2,-.27,1,'ardent')
  add('cargo',-178,-9,-.78)
  add('pylon',-172,-8,.27)
  add('crate',-188,20,.32)
  add('crate',-185,22,2.4)
  add('cell',-186,3,1.9)
  add('cache',-193,34,-.17,1,'manifest')
  add('terminal',285,589,.14,1,'race')
  add('tent',277,602,2.62)
  add('gate',294,586,PI,.74)
  add('gate',276,586,0,.74)
  add('lamp',282,593)
  add('hut',-509,692,PI/2,.9)
  add('mast',-496,685,0,.94)
  add('cache',-483,693,.37,1,'coast')
  add('spire',811,-233,0,2.2)
  add('spire',818,-236,0,1.73)
  add('spire',809,-243,0,1.12)
  add('relay',807,-225,.52,1.38)
  add('cache',818,-226,0,1,'needle')
  for(const [id,x,z] of WAYSTATIONS)add('tether',x,z,0,1,'travel-'+id)
  BLACK_BOXES.forEach(([x,z],i)=>add('echo',x,z,0,1,'echo-'+i))
  SURVEYS.forEach(([x,z],i)=>add('conduit',x,z,0,1,'survey-'+i))
  // Baked deposit coordinates keep object IDs stable across terrain revisions.
  for(const [id,x,z,a,size] of minerals as [string,number,number,number,number][]){
    if(land.height(x,z)<.9||land.slope(x,z)<.54)continue
    add(id.startsWith('treasure-')?'cache':'shard',x,z,a,size,id)
  }
}
