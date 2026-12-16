import {checksums} from './checksums.mjs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {mkdir,mkdtemp,readFile,writeFile,readlink,copyFile,rename,rm} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'

assert.equal(process.platform,'darwin','Build the disk image on macOS.')
const {version}=JSON.parse(await readFile('package.json','utf8'))
const prefix='aayux-fallen-orbit-'+version
const base=prefix+'-macOS-universal'
const disk=base+'.dmg',archive=base+'.zip',web=prefix+'-offline.html'
const title='AAYUX - Fallen Orbit'
const run=(cmd,args)=>execFileSync(cmd,args,{stdio:'inherit'})
const work=await mkdtemp(join(tmpdir(),'aayux-disk-'))
const app=join(work,'AAYUX.app')
const mount=join(work,'mounted')
const hash=async path=>createHash('sha256').update(await readFile(path)).digest('hex')

// Use the exact executable in the release ZIP. Finder metadata can change on
// the Desktop, so avoid repacking an app a player has already opened.
run('ditto',['-x','-k','release/'+archive,work])
run('codesign',['--verify','--deep','--strict',app])
const mark=(await readFile('assets/brand/aayux.svg','utf8')).replace(/<svg[^>]*>/,'').replace('</svg>','')
const artwork=`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="438" viewBox="0 0 720 438">
 <defs>
  <linearGradient id="night" x2=".3" y2="1"><stop stop-color="#123343"/><stop offset="1" stop-color="#09151c"/></linearGradient>
  <radialGradient id="haze"><stop stop-color="#ffb463" stop-opacity=".37"/><stop offset="1" stop-color="#ffb463" stop-opacity="0"/></radialGradient>
  <linearGradient id="bar" gradientUnits="userSpaceOnUse" x1="321" x2="396" y1="205" y2="205"><stop stop-color="#fbba72" stop-opacity=".04"/><stop offset="1" stop-color="#fbba72"/></linearGradient>
 </defs>
 <rect width="720" height="438" fill="url(#night)"/>
 <circle cx="734" cy="-120" r="397" fill="url(#haze)"/>
 <g stroke="#b8dfe9" stroke-opacity=".165" stroke-width=".8" fill="none" transform="rotate(-17 360 220)">
  <ellipse cx="360" cy="236" rx="540" ry="164"/>
  <ellipse cx="360" cy="236" rx="570" ry="171" stroke-dasharray="3 10"/>
  <ellipse cx="360" cy="236" rx="590" ry="184"/>
 </g>
 <g transform="translate(244.4 40) scale(.4)" fill="#fafaf2">${mark}</g>
 <g font-family="Helvetica Neue,Helvetica,Arial,sans-serif" text-anchor="middle">
   <text x="363" y="101" font-size="10" fill="#ffc388" letter-spacing="5.7">FALLEN ORBIT</text>
   <g fill="#18343e" fill-opacity=".9" stroke="#aec7cf" stroke-opacity=".18">
    <rect x="104" y="135" width="197" height="167" rx="22"/>
    <rect x="419" y="135" width="197" height="167" rx="22"/>
   </g>
   <path d="M321 205h75" stroke="url(#bar)" stroke-width="2"/>
   <path d="m382 191 14 14-14 14" fill="none" stroke="#ffb573" stroke-width="2.6"/>
   <text x="360" y="350" font-size="17" fill="#f4f6f3" font-weight="500">Drag AAYUX into Applications</text>
   <text x="360" y="379" font-size="13" fill="#b2c5cb">Eject this disk, then open the game from Applications.</text>
   <text x="360" y="416" font-size="10" fill="#89a3ab" letter-spacing="1.2">Aayush Kumar Shrivastav    ·    v${version}</text>
 </g>
</svg>`
for(const scale of [1,2]){
  const target=join(work,scale===1?'install.png':'install@2x.png')
  await sharp(Buffer.from(artwork),{density:72*scale}).png().toFile(target)
}
const layout={title,format:'UDZO',filesystem:'HFS+',background:join(work,'install.png'),
  icon:join(app,'Contents/Resources/AAYUX.icns'),'icon-size':104,'text-size':13,
  window:{position:{x:155,y:133},size:{width:720,height:438}},
  contents:[{path:app,x:202,y:202},{type:'link',path:'/Applications',x:518,y:202}]}
const spec=join(work,'installer.json')
await writeFile(spec,JSON.stringify(layout))
const args=['-s',spec,title,join(work,disk)]
if(process.env.DMGBUILD)run(process.env.DMGBUILD,args)
else run('uvx',['--from','dmgbuild==2.0.0','dmgbuild',...args])
run('hdiutil',['verify',join(work,disk)])
await mkdir(mount)
run('hdiutil',['attach','-readonly','-nobrowse','-mountpoint',mount,join(work,disk)])
try{
  const bundle=join(mount,'AAYUX.app')
  assert.equal(await readlink(join(mount,'Applications')),'/Applications')
  run('codesign',['--verify','--deep','--strict',bundle])
  const bin='Contents/MacOS/AAYUX'
  assert.equal(await hash(join(bundle,bin)),await hash(join(app,bin)))
  assert.equal(await hash(join(bundle,'Contents/Resources/Game.html')),await hash(resolve('release',web)))
  const arches=execFileSync('lipo',['-archs',join(bundle,bin)],{encoding:'utf8'}).trim().split(/\s+/)
  assert.ok(arches.includes('arm64')&&arches.includes('x86_64'),'Missing Mac architecture')
  console.log('Verified architectures',arches)
  run(join(bundle,bin),['--smoke-test'])
}finally{
  run('hdiutil',['detach',mount])
}
await copyFile(join(work,disk),'release/'+disk+'.partial')
await rename('release/'+disk+'.partial','release/'+disk)
await checksums()
await rm(work,{recursive:true,force:true})
