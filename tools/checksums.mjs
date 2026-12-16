import {createReadStream} from 'node:fs'
import {readFile,readdir,writeFile,rename} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
const release=join(root,'release')
export async function checksums(){
  const {version}=JSON.parse(await readFile(join(root,'package.json'),'utf8'))
  const prefix='aayux-fallen-orbit-'+version+'-'
  const files=(await readdir(release)).filter(name=>name.startsWith(prefix)&&/\.(dmg|zip|html|exe)$/.test(name)).sort()
  if(!files.length)throw new Error('Build a game package before creating checksums.')
  const sums=[]
  for(const name of files){
    const hash=createHash('sha256')
    for await(const chunk of createReadStream(join(release,name)))hash.update(chunk)
    sums.push(hash.digest('hex')+'  '+name)
  }
  const dest=join(release,'SHA256SUMS.txt')
  await writeFile(dest+'.partial',sums.join('\n')+'\n')
  await rename(dest+'.partial',dest)
  console.log(sums.join('\n'))
}
if(process.argv[1]===fileURLToPath(import.meta.url))await checksums()
