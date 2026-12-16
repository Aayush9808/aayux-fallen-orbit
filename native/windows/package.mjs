import {checksums} from '../../tools/checksums.mjs'
import {build,Platform,Arch} from 'electron-builder'
import {copyFile,readFile,mkdir,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import sharp from 'sharp'
import assert from 'node:assert/strict'

const here=fileURLToPath(new URL('.',import.meta.url))
const root=join(here,'../..')
const out=join(here,'out')
const release=join(root,'release')
const {version}=JSON.parse(await readFile(join(here,'package.json'),'utf8'))
assert.equal(version,JSON.parse(await readFile(join(root,'package.json'),'utf8')).version)
const prefix='aayux-fallen-orbit-'+version
const setup=prefix+'-windows-x64-setup.exe',zip=prefix+'-windows-x64-portable.zip'
await mkdir(release,{recursive:true})
await copyFile(join(root,'Play AAYUX.html'),join(here,'Game.html'))
// Windows icon bundle with lossless frames at common scaling levels.
const sizes=[16,24,32,48,64,128,256]
const frames=await Promise.all(sizes.map(n=>sharp(join(root,'native/macos/Icon.svg')).resize(n,n).png().toBuffer()))
const header=Buffer.alloc(6+16*sizes.length)
header.writeUInt16LE(1,2);header.writeUInt16LE(sizes.length,4)
let offset=header.length
frames.forEach((data,i)=>{
  const k=6+16*i
  header[k]=header[k+1]=sizes[i]&255
  header.writeUInt16LE(1,k+4);header.writeUInt16LE(32,k+6)
  header.writeUInt32LE(data.length,k+8);header.writeUInt32LE(offset,k+12)
  offset+=data.length
})
await writeFile(join(here,'AAYUX.ico'),Buffer.concat([header,...frames]))
await build({
  projectDir:here,
  targets:Platform.WINDOWS.createTarget(['nsis','zip'],Arch.x64),
  publish:'never',
  config:{
    appId:'io.github.aayush9808.aayux-fallen-orbit',
    productName:'AAYUX',copyright:'Created by Aayush Kumar Shrivastav',
    directories:{output:out},
    asar:true,files:['Game.html','main.cjs','package.json'],
    npmRebuild:false,electronLanguages:['en-US','en-GB'],
    win:{icon:'AAYUX.ico',signExecutable:false,artifactName:zip,requestedExecutionLevel:'asInvoker'},
    nsis:{artifactName:setup,oneClick:false,perMachine:false,allowElevation:false,allowToChangeInstallationDirectory:true,
      createDesktopShortcut:true,createStartMenuShortcut:true,shortcutName:'AAYUX',uninstallDisplayName:'AAYUX: Fallen Orbit',differentialPackage:false}
  }
})
for(const name of [setup,zip]){
  await copyFile(join(out,name),join(release,name))
}
await checksums()
