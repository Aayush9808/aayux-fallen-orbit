import { readEntry } from '../core/platform'
export type Settings = {
  quality: 'adaptive'|'performance'|'high'|'ultra'
  fov: number, sensitivity: number, invert: boolean, assist: boolean,
  sway: number, master: number, effects: number, score: number, radio: number,
  difficulty: 'story'|'standard'|'veteran', guides: boolean,
  subtitle: boolean, fps: boolean, flash: boolean, autoSprint: boolean
}
export const defaults:Settings={
  quality:'adaptive',fov:63,sensitivity:1,invert:false,assist:true,sway:.75,master:.72,effects:.85,score:.68,radio:.92,
  difficulty:'standard',guides:true,subtitle:true,fps:false,flash:true,autoSprint:false
}
export const SETTINGS_KEY='aayux.fallen-orbit.prefs.1'
export function readSettings():Settings{
  try {return {...defaults,...JSON.parse(readEntry(SETTINGS_KEY)||'{}')}}
  catch{return {...defaults}}
}
