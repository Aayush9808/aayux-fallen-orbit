import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdtemp,mkdir,readFile,copyFile,cp,rm,writeFile,rename,stat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import sharp from 'sharp'
import assert from 'node:assert/strict'

assert.equal(process.platform,'darwin','Run this packaging step on macOS.')
const run=(command,args)=>execFileSync(command,args,{stdio:'inherit'})
const {version}=JSON.parse(await readFile('package.json','utf8'))
const title='AAYUX'
const bundle=title+'.app'
// Sign in an isolated staging directory. Synced Desktop folders can attach
// Finder metadata to an incomplete app while it is being built.
const root=await mkdtemp(join(tmpdir(),'aayux-mac-'))
const archs=['arm64','x86_64']
const contents=root+'/'+bundle+'/Contents'
const res=contents+'/Resources'
const exe=contents+'/MacOS/'+title
const iconset=root+'/AAYUX.iconset'
const prefix='release/aayux-fallen-orbit-'+version
const archive=prefix+'-macOS-universal.zip'
const web=prefix+'-offline.html'

await Promise.all(['release',res,contents+'/MacOS',iconset].map(p=>mkdir(p,{recursive:true})))
const appFile='Play AAYUX.html'
await copyFile(appFile,res+'/Game.html')
await copyFile(appFile,web)
await cp('licenses',res+'/licenses',{recursive:true})
await copyFile('CREDITS.md',res+'/CREDITS.md')
await mkdir(res+'/art',{recursive:true})
await copyFile('art/prompts.md',res+'/art/prompts.md')
const info=await readFile('native/macos/Info.plist','utf8')
assert.ok(info.includes('<string>'+version+'</string>'),'Set the marketing version in Info.plist')
await writeFile(contents+'/Info.plist',info)
run('plutil',['-lint',contents+'/Info.plist'])
for(const size of [16,32,128,256,512]){
  for(const scale of [1,2]){
    const s=size*scale
    const dst=iconset+'/icon_'+size+'x'+size+(scale===2?'@2x':'')+'.png'
    await sharp('native/macos/Icon.svg').resize(s,s).png().toFile(dst)
  }
}
run('iconutil',['-c','icns',iconset,'-o',res+'/AAYUX.icns'])
const bins=[]
for(const arch of archs){
  const binary=root+'/AAYUX-'+arch
  run('swiftc',['-O','-parse-as-library','-target',arch+'-apple-macosx13.0','native/macos/Pilot.swift','-o',binary])
  bins.push(binary)
}
run('lipo',['-create',...bins,'-output',exe])
run('lipo',['-archs',exe])
run('codesign',['--force','--sign','-','--timestamp=none',root+'/'+bundle])
run('codesign',['--verify','--deep','--strict','--verbose=2',root+'/'+bundle])
await rm(archive,{force:true})
run('ditto',['-c','-k','--norsrc','--keepParent',root+'/'+bundle,archive])
const test=root+'/verify'
run('ditto',['-x','-k',archive,test])
run('codesign',['--verify','--deep','--strict',test+'/'+bundle])
run(test+'/'+bundle+'/Contents/MacOS/AAYUX',['--smoke-test'])
if(await stat(bundle).catch(()=>false)){
  const existing=await readFile(bundle+'/Contents/Info.plist','utf8')
  assert.ok(existing.includes('io.github.aayush9808.aayux-fallen-orbit'))
  await rename(bundle,root+'/previous.app')
}
await rename(test+'/'+bundle,bundle)
await rm(root,{recursive:true,force:true})
const sums=[]
for(const path of [archive,web]){
  const hash=createHash('sha256').update(await readFile(path)).digest('hex')
  sums.push(hash+'  '+path.split('/').pop())
}
await writeFile('release/SHA256SUMS.txt',sums.join('\n')+'\n')
console.log(sums.join('\n'))
