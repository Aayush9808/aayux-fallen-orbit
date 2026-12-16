import {desktop} from './platform'
import { clamp, abs, vec } from './math'

export type Command = {
  x:number,z:number,lookX:number,lookY:number,fire:boolean,aim:boolean,sprint:boolean,space:boolean,crouch:boolean,pressed:Set<string>,slot:number
}
export const neutral=():Command=>({x:0,z:0,lookX:0,lookY:0,fire:false,aim:false,sprint:false,space:false,crouch:false,pressed:new Set(),slot:-1})
export const gameKeys=new Set(('KeyW KeyS KeyA KeyD ShiftLeft ShiftRight Space KeyC ControlLeft KeyQ KeyE KeyF KeyR KeyV KeyX KeyH KeyZ Digit1 Digit2 Digit3 KeyM KeyG KeyP KeyJ KeyI KeyL Tab Escape Enter ArrowUp ArrowDown ArrowLeft ArrowRight KeyT KeyY KeyB KeyN KeyO KeyK KeyU Backspace BracketLeft BracketRight KeyB KeyL KeyR KeyD').split(' '))
export class Input {
  held=new Set<string>()
  pressed=new Set<string>()
  buttons=new Set<number>()
  mouseX=0;mouseY=0;wheel=0
  lastX=0;lastY=0;dragging=false
  locked=false
  usePad=false
  prevPad:boolean[]=[]
  padTime=0
  touchMove=[0,0]
  touchLook=[0,0]
  constructor(public canvas:HTMLCanvasElement,public active:()=>boolean,public nav:(code:string)=>void,public unlock:()=>void) {
    if(desktop){
      window.addEventListener('aayux-look',e=>{
        if(!this.active()||!this.locked)return
        const [x,y]=(e as CustomEvent<[number,number]>).detail
        this.mouseX+=x;this.mouseY+=y
        this.usePad=false
      })
      window.addEventListener('aayux-pause',()=>{
        this.clear();this.locked=false
        if(this.active())this.unlock()
      })
    }
    window.addEventListener('keydown',e=>{
      if(e.metaKey||e.altKey||e.ctrlKey&&e.code!=='ControlLeft')return
      if(!gameKeys.has(e.code))return
      const target=e.target as HTMLElement
      if((target?.tagName==='INPUT'||target?.tagName==='SELECT'||target?.tagName==='BUTTON')&&!active()&&['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Space','Enter','Tab'].includes(e.code))return
      if(e.code!=='Tab'||active())e.preventDefault()
      if(!e.repeat){
        this.usePad=false
        this.held.add(e.code)
        if(this.active())this.pressed.add(e.code)
        this.nav(e.code)
      }
    })
    window.addEventListener('keyup',e=>{this.held.delete(e.code)})
    document.addEventListener('pointerlockchange',()=>{
      const before=this.locked
      this.locked=document.pointerLockElement===canvas
      this.mouseX=0;this.mouseY=0
      if(before&&!this.locked&&this.active()){this.clear();this.unlock()}
    })
    document.addEventListener('pointerlockerror',()=>{this.locked=false})
    canvas.addEventListener('pointerdown',e=>{
      if(!this.active()||e.pointerType==='touch')return
      this.usePad=false
      this.lastX=e.clientX;this.lastY=e.clientY
      if(!this.locked)this.request()
      this.buttons.add(e.button)
      this.pressed.add('Mouse'+e.button)
      this.dragging=true
    })
    window.addEventListener('pointerup',e=>{
      this.buttons.delete(e.button)
      this.dragging=this.buttons.size>0
    })
    window.addEventListener('mousemove',e=>{
      if(!this.active())return
      if(!desktop&&(this.locked||this.dragging)){
        if(abs(e.movementX)<700&&abs(e.movementY)<700){
          this.mouseX+=e.movementX;this.mouseY+=e.movementY
          if(abs(e.movementX)+abs(e.movementY)>1)this.usePad=false
        }
      }
      this.lastX=e.clientX;this.lastY=e.clientY
    })
    window.addEventListener('contextmenu',e=>{if(this.active())e.preventDefault()})
    canvas.addEventListener('wheel',e=>{
      if(!this.active())return
      e.preventDefault()
      this.wheel+=e.deltaY
    },{passive:false})
    window.addEventListener('blur',()=>this.clear())
  }
  request(){
    if(desktop){
      if(!this.active()||this.locked)return
      this.locked=true;desktop.postMessage({op:'capture',enabled:true})
      return
    }
    if(this.usePad||this.locked||!this.canvas.requestPointerLock||matchMedia('(pointer: coarse)').matches)return
    try{this.canvas.requestPointerLock()?.catch(()=>{})}catch{}
  }
  release(){
    this.clear()
    if(desktop&&this.locked){this.locked=false;desktop.postMessage({op:'capture',enabled:false})}
    if(document.pointerLockElement)document.exitPointerLock()
  }
  clear(){
    this.held.clear();this.pressed.clear();this.buttons.clear();this.mouseX=0;this.mouseY=0;this.wheel=0;this.dragging=false
    this.touchMove=[0,0];this.touchLook=[0,0]
  }
  // Controller buttons are remapped to the same simulation commands used by keys.
  pad(){
    const pad=Array.from(navigator.getGamepads?.()??[]).find(p=>p?.connected)
    if(!pad){this.prevPad=[];return null}
    const play=this.active()
    const names=play?['Space','KeyF','KeyE','KeyY','KeyQ','KeyV','','','KeyM','Escape','ShiftLeft','KeyR','KeyH','KeyX','KeyG','KeyJ']
      :['Enter','Escape','KeyE','KeyY','BracketLeft','BracketRight','','','KeyM','Escape','','','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
    const now=pad.buttons.map(b=>b.pressed)
    for(let i=0;i<names.length;i++){
      if(names[i]&&now[i]&&!this.prevPad[i]){
        this.usePad=true
        if(play)this.pressed.add(names[i])
        this.nav(names[i])
      }
    }
    this.prevPad=now
    return pad
  }
  sample(dt:number,pad:Gamepad|null):Command {
    const has=(...keys:string[])=>keys.some(k=>this.held.has(k))
    const axis=(i:number)=>{
      const v=pad?.axes[i]||0
      return Math.sign(v)*clamp((abs(v)-.16)/.84)
    }
    const btn=(i:number)=>Boolean(pad?.buttons[i]?.pressed)
    const q=neutral()
    q.x=clamp(Number(has('KeyD'))-Number(has('KeyA'))+axis(0)+this.touchMove[0],-1,1)
    q.z=clamp(Number(has('KeyW'))-Number(has('KeyS'))-axis(1)-this.touchMove[1],-1,1)
    if(abs(axis(2))+abs(axis(3))+abs(axis(1))+abs(axis(0))>.16)this.usePad=true
    q.lookX=this.mouseX*.00225+dt*(axis(2)*3.09+(+has('ArrowRight')- +has('ArrowLeft'))*2.1)
    q.lookY=this.mouseY*.00225+dt*(axis(3)*2.14+(+has('ArrowDown')- +has('ArrowUp'))*1.55)
    q.fire=this.buttons.has(0)||this.pressed.has('Mouse0')||btn(7)||has('KeyK')
    q.aim=this.buttons.has(2)||btn(6)||has('KeyL')
    q.sprint=has('ShiftLeft','ShiftRight')||btn(10)||btn(4)&&btn(0)
    q.space=has('Space')||btn(0)
    q.crouch=has('KeyC','ControlLeft')
    q.pressed=this.pressed
    q.slot=q.pressed.has('Digit1')?0:q.pressed.has('Digit2')?1:q.pressed.has('Digit3')?2:
      this.wheel<0?-3:this.wheel>0||q.pressed.has('KeyY')?-2:-1
    this.pressed=new Set()
    this.mouseX=this.mouseY=this.wheel=0
    return q
  }
}
