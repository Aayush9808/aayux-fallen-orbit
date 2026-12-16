import { Vector3 } from 'three'

export const PI = Math.PI, TAU = PI * 2, DEG = PI / 180
export const { sin, cos, sqrt, abs, min, max, atan2, hypot, exp, floor, round, pow } = Math
export const clamp = (x: number, a = 0, b = 1) => min(b, max(a, x))
export const ease = (t: number) => t * t * (3 - 2 * t)
export const smooth = (a: number, b: number, t: number) => ease(clamp((t - a) / (b - a)))
export const mix = (a: number, b: number, t: number) => a + t * (b - a)
export const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * exp(-k * dt)
export const wrap = (a: number) => a - TAU * floor((a + PI) / TAU)
export const turn = (a: number, target: number, k: number, dt: number) => a + wrap(target - a) * (1-exp(-k*dt))
export const sq = (x: number) => x * x
export const d2 = (ax:number,az:number,bx:number,bz:number) => sq(ax-bx)+sq(az-bz)
export type Point = { x: number, z: number }
export const dist = (a:Point,b:Point) => sqrt(d2(a.x,a.z,b.x,b.z))
export const bearing = (a:Point,b:Point) => atan2(b.x-a.x,a.z-b.z)
export const vec = (x=0,y=0,z=0) => new Vector3(x,y,z)
export const forward = (yaw:number,pitch=0) => vec(sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch))
export const right = (yaw:number) => vec(cos(yaw),0,sin(yaw))
export const random = (seed:number) => () => {
  seed = (seed + 0x6D2B79F5) | 0
  let n = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  n ^= n + Math.imul(n ^ (n >>> 7), 61 | n)
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296
}
export const distanceText = (d:number) => d >= 1000 ? (d/1000).toFixed(2)+' km' : Math.round(Math.max(0,d))+' m'
export const timeText = (s:number) => Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
export const pad = (n:number) => String(n).padStart(2,'0')
export const up = vec(0,1,0)
export type V3 = Vector3
