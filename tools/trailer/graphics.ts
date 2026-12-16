import logoSVG from '../../assets/brand/aayux.svg?raw'
import {clamp,mix,smooth} from '../../src/core/math'
const logo=new Image()
const ink='#fafaf2',amber='#ffb575'
export async function startGraphics(){
  logo.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(logoSVG.replace('<svg ','<svg width="2312" height="352" '))
  await Promise.all([logo.decode(),document.fonts.load('600 50px Space'),document.fonts.load('500 32px Plex'),document.fonts.load('600 42px Barlow')])
}
type Brush=CanvasRenderingContext2D
function type(c:Brush,line:string,x:number,y:number,font:string,color:string,spacing=0){
  c.fillStyle=color;c.font=font;c.letterSpacing=spacing+'px'
  c.fillText(line,x+spacing/2,y)
  c.letterSpacing='0px'
}
function title(c:Brush,x:number,y:number,w:number,small=false){
  c.save()
  const h=w*88/578
  c.shadowBlur=w*.019;c.shadowColor='rgba(0,14,23,.72)';c.shadowOffsetY=w*.002
  c.drawImage(logo,x-w*.5,y,w,h)
  const size=w*(small?.077:.053)
  type(c,'FALLEN ORBIT',x,y+h+w*(small?.081:.068),'600 '+size+'px Space',ink,w*(small?.031:.034))
  c.restore()
}
function shade(c:Brush,h:number,w:number,y:number,amount:number){
  const shade=c.createLinearGradient(0,h*y,0,h)
  shade.addColorStop(0,'rgba(2,12,21,0)');shade.addColorStop(.66,'rgba(2,12,21,'+amount*.73+')')
  shade.addColorStop(1,'rgba(1,11,17,'+amount+')')
  c.fillStyle=shade;c.fillRect(0,h*y,w,h)
}
export function compose(c:Brush,portrait:boolean,id:string,t:number,u:number,time:number){
  const w=portrait?1080:1920,h=portrait?1350:1080,cx=w/2
  c.save();c.scale(c.canvas.width/w,c.canvas.height/h)
  c.textAlign='center';c.textBaseline='middle'
  if(time<6){
    c.save()
    c.globalAlpha=(1-smooth(5.32,5.94,time))*.98
    const x=portrait?177:206,y=portrait?81:72,W=portrait?236:247
    const wash=c.createRadialGradient(x-100,y-28,0,x-100,y-28,481)
    wash.addColorStop(0,'rgba(0,10,15,.59)');wash.addColorStop(1,'rgba(0,10,15,0)')
    c.fillStyle=wash;c.fillRect(0,0,705,555)
    title(c,x,y,W,true)
    c.restore()
  }
  if(['orbit','haven','aurora'].includes(id)){
    const dur=id==='orbit'?3.5:id==='haven'?2.5:2
    const appear=smooth(0,.3,t)
    c.save()
    const alpha=appear*(1-smooth(dur-.32,dur-.04,t))
    c.globalAlpha=alpha
    shade(c,h,w,.54,.81)
    const y=h*(portrait?.818:.843)+10*(1-appear)
    c.shadowColor='rgba(1,11,19,.86)';c.shadowBlur=10;c.shadowOffsetY=2
    if(id==='orbit'){
      const body=' people sleep in orbit.'
      const textStyle='600 '+(portrait?57:60)+'px Space'
      c.font=textStyle
      const left=cx-c.measureText('12,000'+body).width*.5
      c.textAlign='left'
      type(c,'12,000',left,y,textStyle,amber)
      type(c,body,left+c.measureText('12,000').width,y,textStyle,ink)
    }else{
      const isQuote=id==='aurora'
      if(isQuote)type(c,'IONA VALE',cx,y-64,'500 23px Plex',amber,5.4)
      type(c,isQuote?'“Bring our people home.”':'Their ship is losing altitude.',cx,y,'600 '+(portrait?57:60)+'px Space',ink)
    }
    c.restore()
  }
  if(id==='end'){
    const enter=smooth(0,.47,t)
    const wash=c.createLinearGradient(0,0,0,h)
    wash.addColorStop(0,'rgba(3,13,21,.39)');wash.addColorStop(.31,'rgba(3,16,28,.71)')
    wash.addColorStop(.7,'rgba(1,16,25,.84)');wash.addColorStop(1,'rgba(0,11,19,.93)')
    c.fillStyle=wash;c.fillRect(0,0,w,h)
    c.fillStyle='rgba(2,11,17,'+(1-enter)*.93+')';c.fillRect(0,0,w,h)
    const size=(portrait?831:993)*(1+.033*u)
    c.save()
    c.globalAlpha=smooth(.028,.52,t)
    title(c,cx,h*(portrait?.316:.265)+18*(1-enter),size)
    c.restore()
    const e=smooth(.35,.82,t),creditY=h*(portrait?.628:.653)
    c.globalAlpha=e
    c.fillStyle=amber
    const length=74*e
    for(const side of [-1,1])c.fillRect(cx+side*135,creditY,length*side,1.36)
    type(c,'CREATED BY',cx,creditY,'500 24px Plex',amber,5.1)
    type(c,'Aayush Kumar Shrivastav',cx,creditY+68+12*(1-e),'600 '+(portrait?54:56)+'px Space',ink,.27)
    c.globalAlpha=smooth(3.56,4,t)
    c.fillStyle='#030b12';c.fillRect(0,0,w,h)
  }
  c.restore()
}
