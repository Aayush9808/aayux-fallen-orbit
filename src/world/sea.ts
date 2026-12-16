import { sin } from '../core/math'

// Swell components are shared with the surface shader, including the dispersion rate.
export function seaLevel(x:number,z:number,time:number,storm:number){
  return ( .19*sin(x*.19+z*.24+1.73*time)
          +.107*sin(x*.44-z*.26+2.24*time)
          +.063*sin(x*-.29+z*.87+3.*time)
          +.037*sin(x*1.36+z*.4+3.72*time))*(1+storm*1.5)
}
