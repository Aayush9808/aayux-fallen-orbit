// Store a hemisphere with a log transfer function, decoded in the sky shader.
import sharp from 'sharp'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { FloatType } from 'three'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import fs from 'node:fs/promises'
const run = promisify(execFile)
await fs.mkdir('.work',{recursive:true})
for (const [id,size,exposure,name] of [['06',4,.584,'sky'],['07',2,.30,'clouds']]){
 const asset='kloppenheim_'+id+'_puresky', path='.work/'+asset+'_'+size+'k.hdr'
 const url='https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/'+size+'k/'+asset+'_'+size+'k.hdr'
 if(!await fs.stat(path).catch(()=>null))await run('curl',['-fLsS','--retry','3',url,'-o',path])
 const file=await fs.readFile(path)
 const {width,height,data}=new HDRLoader().setDataType(FloatType).parse(file.buffer.slice(file.byteOffset,file.byteOffset+file.length))
 const pixels=Buffer.alloc(width*height/2*3)
 for(let i=0;i<pixels.length;i++)pixels[i]=Math.min(255,Math.round(Math.log2(1+data[Math.floor(i/3)*4+i%3]/exposure)*65))
 await sharp(pixels,{raw:{width,height:height/2,channels:3}}).webp({quality:96,smartSubsample:true}).toFile('assets/textures/'+name+'.webp')
}
