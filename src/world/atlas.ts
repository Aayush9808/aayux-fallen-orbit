import { dist, type Point } from '../core/math'

// Coordinates are in metres. North is -Z, sea level is 0.
export const SITES = [
  {id:'rise',   name:'Kestrel Rise',   x:8, z:680, height:68, pad:10, width:100},
  {id:'pod',    name:'Drop Nine',      x:4, z:627, height:55, pad:7, width:50},
  {id:'haven',  name:'Haven',          x:30, z:486, height:13, pad:36, width:100},
  {id:'choir',  name:'The Wind Choir', x:-596, z:96, height:32, pad:33, width:155},
  {id:'kiln',   name:'Cinder Works',   x:594, z:129, height:21, pad:46, width:145},
  {id:'lens',   name:'Frostline',      x:395, z:-470, height:69, pad:51, width:144},
  {id:'crown',  name:'The Crown',      x:-112,z:-782, height:26, pad:72, width:160},
  {id:'garden', name:'Vesper Grove',   x:-695,z:-536, height:23, pad:22, width:105},
  {id:'wreck',  name:'The Ardent',     x:-185,z:4, height:9, pad:26, width:90},
  {id:'race',   name:'Slipstream',     x:285,z:598, height:8, pad:18, width:65},
  {id:'watch',  name:'Solace Point',   x:-497,z:692, height:19, pad:17, width:88},
  {id:'spire',  name:'Needle Bay',     x:804,z:-234, height:19, pad:20, width:67},
] as const
export type Site = typeof SITES[number]
export type SiteId = Site['id']
export const site = (id: SiteId) => SITES.find(s => s.id===id)!
export const ISLANDS: [number,number,number,number,number][] = [
  // Center, extent, high-water relief
  [  18, 654, 199, 239, 64], [-152,616,89,154,85], [167,586,99,125,76],
  [-601,  92, 220, 199, 61], [-757, -54,118,128,76], [-720,208,157,100,76],
  [ 604, 122, 209, 199, 50], [740,180,148,141,74], [587,-24,128,115,65],
  [ 419,-482, 213, 207,105], [310,-636,170,143,119], [572,-585,80,102,79],
  [-129,-794, 182, 163, 53], [-239,-885,106,112,78], [-36,-960,85,104,58],
  [-677,-557, 152, 139, 53], [-493,-458,69,89,65], [-719,-699,105,92,71],
  [-190, -52,  93, 128, 38], [-110,-145,54,91,66], [-238,64,57,62,34],
  [ 287, 618,  66,  88, 28], [447, 737,62,59,58], [365,837,40,53,74],
  [-481, 677, 128, 162, 43], [-619,636,83,79,81], [-338,550,55,57,57],
  [ 810,-254,  86,  96, 60], [786,-401,53,60,89], [895,-340,47,52,71],
  [ -12, 220,  40,  34, 36], [183,284,49,68,30], [120,-216,38,51,52],
  [-376,-200,  62,  45, 57], [-325,307,51,55,51], [812,510,83,103,77],
  [  50,-520,  43,  56, 31], [-52,-426,50,45,43], [-892,323,77,112,56],
]
export const PEAKS: [number,number,number,number,number][] = [
  [-151,598,86,113,132],[162,616,96,120,105],[-30,782,184,105,92],
  [ -84,515,54,99,64],[138,520,62,80,56],[-219,529,42,80,114],
  [-758,104,114,151,119],[-610,-45,128,70,72],[-717,-89,68,72,101],
  [734,96,145,100,123],[566,-5,76,100,95],[669,259,65,94,88],
  [416,-607,184,107,164],[263,-628,99,134,136],[548,-528,85,112,93],
  [-228,-897,90,117,108],[-752,-638,88,99,152],[-622,-609,67,83,66],
  [-180,-110,71,116,111],[-535,625,64,122,96],[776,-274,65,62,94],
]
// Tall wind collectors and their controls, visited in any order.
export const TOWERS = [[-530,30,39],[-690,90,53],[-561,181,27]]
export const ROUTES = [
  [[8,680,68],[6,656,63],[-1,642,59],[4,627,55],[12,610,49],[9,595,45],
   [-4,570,35],[4,548,28],[21,531,21],[30,508,13],[30,486,13],[30,450,13],[32,419,-1]],
  ...TOWERS.map(t=>[[-596,96,32],t]),
  [[594,129,21],[541,132,21],[504,149,13],[465,167,1]],
  [[395,-470,69],[393,-406,64],[406,-358,36],[384,-285,2]],
  [[-112,-782,26],[-118,-705,26],[-111,-629,0]],
]
export const region = (pos: Point) => {
  let best=Infinity, current: Site | undefined
  for(const s of SITES){
    const d=dist(s,pos) / s.width
    if(d<best){best=d;current=s}
  }
  return best<1.8?current!.name:'Pale Meridian'
}
export const RACE = [
  [285,563],[314,499],[383,376],[340,240],[242,149],[118,143],[18,159],
  [-83,214],[-157,332],[-73,385],[72,372],[187,398],[269,477],[285,563]
]
