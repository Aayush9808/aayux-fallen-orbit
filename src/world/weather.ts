import { smooth, sin, cos, TAU, max } from '../core/math'
export type LightingMix = { day:number, dusk:number, storm:number, wet:number, flash:number, hours:number }
export const windState=(t:number)=> {
  const delay = t % 472
  const storm=smooth(82,155,delay)*smooth(258,188,delay)
  const wet=smooth(109,166,delay)*smooth(330,202,delay)
  const flash=Math.pow(max(0,sin(t*17.4)),8)*smooth(.977,.997,sin(t*.83+.3*sin(t*.42)))*storm
  // The long blue hour and short nights keep distant paths readable.
  const phase = t / 1030 * TAU + .245
  const h=.56*sin(phase)+.065
  const day=smooth(-.22,.04,h)
  const dusk=smooth(.44,.065,Math.abs(h))*day
  return {storm,wet,flash,hours:((phase/TAU*24)+6)%24,day,dusk}
}
export const clockTime = (t:number)=>{const hr=windState(t).hours;return String(Math.floor(hr)).padStart(2,'0')+':'+String(Math.floor(hr%1*60)).padStart(2,'0')}

