import emblem from '../../assets/brand/emblem.svg?raw'
import brand from '../../assets/brand/aayux.svg?raw'
const glyphs: Record<string,string>={
  flag:'M5 21V4m0 1 6-2 8 2v10l-8-2-6 2',
  star:'m12 1 2.35 8.65L23 12l-8.65 2.35L12 23l-2.35-8.65L1 12l8.65-2.35Z',
  play:'M6 3 21 12 6 21Z',
  new:'m12 2 9.5 17-9.5-3.5L2.5 19Z M12 15.5V10',
  controls:'M4 5h16l2 13h-4l-3-3H9l-3 3H2L4 5Zm1 5h5M7.5 7.5v5m7-1h1m2-3h1',
  book:'M12 6C8 4 5 4 2 4v15c4 0 7 .3 10 2 3-1.7 6-2 10-2V4c-3 0-6 0-10 2Zm0 0v15 M5 9l4 1m-4 3 4 1',
  gear:'m10 2-.5 2.5-2.3 1.3L4.8 5 2.6 8.7 4.5 11v2l-1.9 2.3L4.8 19l2.4-.8 2.3 1.3L10 22h4l.5-2.5 2.3-1.3 2.4.8 2.2-3.7-1.9-2.3v-2l1.9-2.3L19.2 5l-2.4.8-2.3-1.3L14 2ZM15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0',
  slider:'M2 6h5m4 0h11M2 18h11m4 0h5M2 12h12m4 0h4M7 4v4h4V4zM14 10v4h4v-4zM13 16v4h4v-4z',
  award:'M12 2 3 6v6c0 5 5 8 9 10 4-2 9-5 9-10V6Zm0 5 3.5 4-3.5 4-3.5-4Z',
  next:'m9 5 7 7-7 7',
  back:'m15 5-7 7 7 7',
  arrow:'M2 12h19m-7-7 7 7-7 7',
  audio:'M3 9h4l5-5v16l-5-5H3zm13-1q4 4 0 8m3-11q7 7 0 14',
  mute:'M3 9h4l5-5v16l-5-5H3zm13 0 6 6m0-6-6 6',
  full:'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',
  small:'M9 2v7H2m13-7v7h7m0 6h-7v7m-6 0v-7H2',
  exit:'M10 3H3v18h7M9 12h13m-5-5 5 5-5 5',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 17v-6h-1m1-4v.4',
  map:'m2 6 7-3 6 3 7-3v15l-7 3-6-3-7 3Zm7-3v15m6-12v15',
  diamond:'M12 1 23 12 12 23 1 12Zm0 6 5 5-5 5-5-5Z',
  target:'m12 2 10 10-10 10L2 12Zm0 6v5m0 3v.2',
  health:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
  shield:'m12 2 8.5 3.5V12c0 4-4.5 8-8.5 10-4-2-8.5-6-8.5-10V5.5ZM7 8l5-2 5 2',
  hex:'m12 2 9 5v10l-9 5-9-5V7Zm9 5-9 5-9-5m9 5v10',
  bolt:'M14 2 4 14h7l-1 8 10-13h-7Z',
  jet:'M3 16 12 8l9 8M3 10l9-8 9 8M7 18l5 4 5-4',
  dash:'m7 4 7 8-7 8M14 4l7 8-7 8M2 7l4 5-4 5',
  pulse:'M2 12h5l3-8 4 16 3-8h5M5 4l-2 3m18 0-2-3M5 20l-2-3m18 0-2 3',
  emitter:'m2 12 5-8h10l5 8-5 8H7Zm4 0 4-5m0 10-4-5m12 0-4-5m0 10 4-5M12 10v4',
  scatter:'m12 2 2 5-2 5-2-5ZM4 9l5 3-1 8-4-5Zm16 0-5 3 1 8 4-5Z',
  heavy:'m12 1 4 10-4 12-4-12Zm-5 3-4 7 4 8m10-15 4 7-4 8',
  drive:'M2 18a11 11 0 0 1 20 0M6 17a7 7 0 0 1 12 0m-6 0 6-10m-6 11v.5',
  cross:'M5 5l14 14M5 19 19 5',
  plus:'M4 12h16M12 4v16',
  minus:'M4 12h16',
  lock:'M5 10h14v11H5ZM8 10V6a4 4 0 0 1 8 0v4m-4 4v3',
  check:'m3 12 6 6L21 6',
  pin:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0Zm-4 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  photo:'M3 6h5l2-3h4l2 3h5v14H3Zm13.5 7a4.5 4.5 0 1 0-9 0 4.5 4.5 0 0 0 9 0',
  travel:'M2 12h20M7 6l-5 6 5 6m10-12 5 6-5 6M12 3v18',
  person:'M17 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM3 22l1-4q8-6 16 0l1 4',
  wave:'M3 10v4m3-8v12m3-10v8m3-13v18m3-15v12m3-10v8m3-6v4',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 6v7l4 2',
  save:'M4 3h13l4 4v14H3V3ZM7 3v6h9V3M7 21v-8h10v8',
  race:'M5 21V4h14l-2 5 2 5H5m4-9v4h4v4m0-8v4h4',
  compass:'M12 2 22 12 12 22 2 12ZM16 8l-3 5-5 3 3-5Z',
}
export function icon(name:string,cls=''){
  return `<svg class="glyph ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${glyphs[name]||glyphs.star}"/></svg>`
}
export const mark=emblem
export const wordmark=brand
export const keycap=(key:string)=>`<kbd>${key}</kbd>`
export const btn=(action:string,body:string,cls='',label='')=>`<button type="button" data-do="${action}" class="${cls}" ${label?'aria-label="'+label+'" title="'+label+'"':''}>${body}</button>`
export const keys=(k:string,action:string)=>`<span class="keyset">${keycap(k)}${action}</span>`
export const amount=(n:number)=>n.toLocaleString('en-US')
export const action=(name:string,label:string,ico='arrow',primary=true)=>btn(name,`<span>${label}</span>${icon(ico)}`,'action '+(primary?'primary':''))
