// Rebuild bundled, local texture maps from public domain Poly Haven originals.
import sharp from 'sharp'
import fs from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
const run = promisify(execFile)
const sources = { basalt: 'rock_face_03', heath: 'rocky_terrain_02', strand: 'coast_sand_01', trail:'grass_path_2' }
const cache = '.work'
await fs.mkdir(cache,{recursive:true})
async function get(url,name,md5) {
  const path = cache + '/' + name
  if (!await fs.stat(path).catch(()=>null))
    await run('curl',['-fLsS','--retry','3','-A','AAYUXFallenOrbit/1.0 (local game asset preparation)',url,'-o',path])
  const raw = await fs.readFile(path)
  if (md5 && createHash('md5').update(raw).digest('hex')!==md5) throw new Error('Bad download: '+url)
  return raw
}
for (const [key,id] of Object.entries(sources)) {
  const info = JSON.parse(await get('https://api.polyhaven.com/files/'+id,id+'.json'))
  const maps = ['Diffuse','nor_gl','AO']
  const [rgb,normal,ao] = await Promise.all(maps.map(async m=>{
    const {url,md5}=info[m]['1k'].jpg
    const decoded = sharp(await get(url,id+'_'+m+'.jpg',md5)).resize(1024,1024)
    if(m==='AO')decoded.grayscale()
    return decoded.raw().toBuffer()
  }))
  for(let i=0;i<ao.length;i++){
    for(let j=0;j<3;j++)rgb[i*3+j]*=.38+.62*ao[i]/255
  }
  const raw = {width:1024,height:1024,channels:3}
  await sharp(rgb,{raw}).webp({quality:87,smartSubsample:true}).toFile('assets/textures/'+key+'.webp')
  await sharp(normal,{raw}).webp({quality:92,smartSubsample:true}).toFile('assets/textures/'+key+'-n.webp')
  console.log(key,'done')
}
