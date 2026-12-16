/** Native message bridge. The same game also runs in browsers with no host. */
type Shell={postMessage:(data:Record<string,unknown>)=>void}
type HostWindow=Window&{
  webkit?:{messageHandlers?:{aayuxShell?:Shell}}
  aayuxFiles?:Record<string,string>
  aayuxFlush?:()=>void
}
const host=typeof window==='undefined'?undefined:window as HostWindow
export const desktop=host?.webkit?.messageHandlers?.aayuxShell
export function readEntry(key:string){
  if(desktop)return host?.aayuxFiles?.[key]??null
  const value=localStorage.getItem(key)
  if(value!==null||!key.startsWith('aayux.fallen-orbit.'))return value
  // Older builds used the same versioned suffix with a different project prefix.
  // Copy matching records once and keep the originals intact for rollback.
  const suffix=key.slice('aayux'.length)
  const previous=Object.keys(localStorage).find(k=>k.length===key.length&&k.endsWith(suffix))
  if(!previous)return null
  const earlier=localStorage.getItem(previous)
  if(earlier!==null){try{localStorage.setItem(key,earlier)}catch{/* Read-only storage */}}
  return earlier
}
export function writeEntry(key:string,value:string){
  if(desktop){
    if(host?.aayuxFiles)host.aayuxFiles[key]=value
    desktop.postMessage({op:'write',key,value})
  }else localStorage.setItem(key,value)
}
export function addCloseHandler(callback:()=>void){
  if(host)host.aayuxFlush=callback
}
export function exportFile(blob:Blob,filename:string,onError:()=>void){
  if(desktop){
    const read=new FileReader()
    read.onload=()=>desktop.postMessage({op:'saveAs',filename,data:String(read.result).split(',')[1]})
    read.onerror=onError
    read.readAsDataURL(blob)
    return
  }
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob);a.download=filename
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
