import { clamp,min,max,sin,cos,damp,dist,random,type V3,vec,TAU } from './math'
import type { Settings } from '../render/settings'
import type { Game } from '../game/game'
import type { SoundId,Signal } from '../game/profile'

const frequency=(note:number)=>440*Math.pow(2,(note-69)/12)
const BASE:Record<SoundId,[number,number,number,number,OscillatorType,number,number]>={
  // Frequency sweep, length, level, waveform, filtered noise and cutoff.
  ui:[628,913,.099,.061,'sine',.031,4800],tick:[989,762,.068,.034,'sine',.017,5850],
  back:[605,269,.141,.076,'sine',.031,1740],chime:[526,789,.6,.056,'sine',.021,3600],
  hit:[766,144,.092,.086,'triangle',.181,4376],kill:[435,53,.319,.151,'triangle',.493,2550],
  pulse:[470,57,.188,.232,'sawtooth',.31,3180],prism:[232,28,.415,.38,'square',.61,3960],
  lance:[785,32,.7,.399,'sawtooth',.499,2030],hostile:[970,178,.311,.164,'triangle',.151,2290],
  jump:[146,325,.177,.081,'sine',.17,781],land:[124,37,.302,.141,'sine',.4,677],
  step:[81,33,.116,.111,'sine',.247,954],boost:[79,224,.466,.159,'sawtooth',.33,1387],
  splash:[85,144,.343,.054,'sine',.38,2643],dash:[340,46,.322,.142,'sawtooth',.383,1654],
  hiss:[302,83,.364,.057,'triangle',.189,5460],ready:[514,721,.116,.06,'sine',.028,3710],
  pulseScan:[117,572,.923,.153,'sine',.17,1911],pick:[540,763,.243,.087,'sine',.054,3357],
  hitShield:[188,52,.224,.182,'sawtooth',.253,2556],shield:[308,492,.389,.052,'sine',.051,3640],
  explosion:[97,23,1.086,.47,'triangle',.839,1034],alarm:[832,710,.218,.093,'triangle',.014,1769],
  boss:[81,24,2.68,.23,'sawtooth',.33,721],patch:[408,809,.38,.067,'sine',.13,2662],
  drop:[113,45,.477,.185,'triangle',.398,1834],gate:[339,568,.29,.086,'sine',.076,2705],
  thunder:[63,21,3.462,.22,'sine',.596,640],vault:[198,391,.847,.102,'sine',.072,3221],
  hum:[170,138,.73,.044,'triangle',.015,1284],wind:[56,184,2.67,.029,'sine',.143,466],
  call:[972,392,.92,.043,'sine',.015,756]
}
type Ambience={source:AudioBufferSourceNode,filter:BiquadFilterNode,gain:GainNode}
export class Sound {
  ctx?:AudioContext
  main!:GainNode
  fx!:GainNode
  music!:GainNode
  voice!:GainNode
  impulse!:ConvolverNode
  noise!:AudioBuffer
  wind!:Ambience
  rain!:Ambience
  waves!:Ambience
  drive!:OscillatorNode
  driveLevel!:GainNode
  driveNoise!:Ambience
  initialized=false
  nextBeat=0;beat=0
  scoreState=0
  envTimer=0
  random=random(731)
  lastFx:Partial<Record<SoundId,number>>={}
  listener=vec()
  yaw=0
  active=false
  speaking=false
  radioUntil=0
  chirp=4
  constructor(public settings:Settings){}
  enable(){
    if(this.ctx){if(this.ctx.state==='suspended')void this.ctx.resume();return}
    try{
      const ctx=this.ctx=new AudioContext()
      this.main=ctx.createGain()
      const limiter=ctx.createDynamicsCompressor()
      limiter.threshold.value=-11;limiter.knee.value=13;limiter.ratio.value=6;limiter.attack.value=.002;limiter.release.value=.22
      this.main.connect(limiter);limiter.connect(ctx.destination)
      this.music=ctx.createGain();this.fx=ctx.createGain();this.voice=ctx.createGain()
      for(const channel of [this.music,this.fx,this.voice])channel.connect(this.main)
      this.noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
      const raw=this.noise.getChannelData(0);for(let i=0;i<raw.length;i++)raw[i]=2*this.random()-1
      const ir=ctx.createBuffer(2,ctx.sampleRate*2.78,ctx.sampleRate)
      for(let j=0;j<2;j++){
        const output=ir.getChannelData(j)
        for(let i=0;i<output.length;i++)output[i]=(this.random()*2-1)*(1-i/output.length)**4
      }
      this.impulse=ctx.createConvolver();this.impulse.buffer=ir
      const reverb=ctx.createGain();reverb.gain.value=.31
      this.impulse.connect(reverb);reverb.connect(this.main)
      this.wind=this.bed(376,.73,.017)
      this.rain=this.bed(3267,.72,0)
      this.waves=this.bed(781,.64,0)
      this.driveNoise=this.bed(648,1.4,0)
      this.drive=ctx.createOscillator();this.drive.type='triangle';this.drive.frequency.value=58
      this.driveLevel=ctx.createGain();this.driveLevel.gain.value=0
      this.drive.connect(this.driveLevel);this.driveLevel.connect(this.fx);this.drive.start()
      this.nextBeat=ctx.currentTime+.08
      this.initialized=true
      this.updateLevels()
    }catch{this.ctx=undefined}
  }
  updateLevels(){
    if(!this.initialized)return
    const c=this.ctx!,now=c.currentTime
    const {master,score,effects,radio}=this.settings
    for(const [channel,v] of [[this.main,master],[this.music,score],[this.fx,effects],[this.voice,radio]] as const)
      channel.gain.setTargetAtTime(v,now,.034)
  }
  private bed(freq:number,q:number,volume:number):Ambience{
    const c=this.ctx!,source=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain()
    source.buffer=this.noise;source.loop=true
    filter.type='lowpass';filter.frequency.value=freq;filter.Q.value=q
    gain.gain.value=volume
    source.connect(filter);filter.connect(gain);gain.connect(this.fx)
    source.start(0,this.random()*2.81)
    return {source,filter,gain}
  }
  sound(name:SoundId,pos?:V3,pitch=1,volume=1,comms=false){
    const c=this.ctx
    if(!c||!this.initialized||this.settings.master===0||c.state==='suspended')return
    const now=c.currentTime
    if(now-(this.lastFx[name]??-1)<(name==='step'?.126:.034))return
    this.lastFx[name]=now
    let pan=0
    if(pos){
      const diff=pos.clone().sub(this.listener)
      const distance=diff.length()
      volume*=min(1,1.29/(1+distance*.068))
      pan=clamp((cos(this.yaw)*diff.x+sin(this.yaw)*diff.z)/max(3,distance)*.91,-1,1)
    }
    if(volume<=.009)return
    const [f0,f1,len,amp,type,scatter,cut]=BASE[name]
    const end=now+len
    const output=c.createStereoPanner();output.pan.value=pan;output.connect(comms?this.voice:this.fx)
    const env=c.createGain(),a=c.createOscillator(),lp=c.createBiquadFilter()
    a.type=type;a.frequency.setValueAtTime(f0*pitch,now);a.frequency.exponentialRampToValueAtTime(f1*pitch,end)
    lp.frequency.value=type==='sawtooth'||type==='square'?min(cut,1506):cut
    a.connect(lp);lp.connect(env);env.connect(output)
    env.gain.setValueAtTime(.00001,now)
    env.gain.exponentialRampToValueAtTime(max(.0001,amp*volume),now+min(.01,len*.09))
    env.gain.exponentialRampToValueAtTime(.00001,end+.026)
    a.start(now);a.stop(end+.05)
    if(scatter>.01){
      const noise=c.createBufferSource(),filter=c.createBiquadFilter(),level=c.createGain()
      noise.buffer=this.noise;filter.frequency.value=cut*pitch
      filter.frequency.exponentialRampToValueAtTime(max(140,cut*.19),end)
      level.gain.setValueAtTime(.001,now)
      level.gain.exponentialRampToValueAtTime(scatter*volume,now+.006)
      level.gain.exponentialRampToValueAtTime(.00001,end)
      noise.connect(filter);filter.connect(level);level.connect(output)
      noise.start(now,this.random()*.78);noise.stop(end+.01)
    }
    if(name==='vault'||name==='gate'||name==='chime'||name==='pick'||name==='pulseScan'){
      const chord=name==='vault'?[50,57,62,66,73]:name==='pulseScan'?[57,64,69]:[78,85]
      chord.forEach((n,i)=>this.note(n,now+.09*i,name==='vault'?2.4:.74,.042*volume,.012,'sine',this.fx))
    }
    if(['lance','explosion','prism','pulse','boss'].includes(name))
      this.note(name==='pulse'?38:28,now,.62,.22*volume,.008,'sine',this.fx)
  }
  private note(n:number,at:number,len:number,amp:number,attack:number,type:OscillatorType='sine',out=this.music,detune=0){
    const c=this.ctx!,a=c.createOscillator(),level=c.createGain(),dest=c.createStereoPanner()
    a.type=type;a.frequency.value=frequency(n);a.detune.value=detune
    const l=c.createBiquadFilter()
    l.frequency.value=frequency(n)*2.9;l.Q.value=.04
    dest.pan.value=(this.random()-.5)*.86
    level.gain.setValueAtTime(.00001,at)
    level.gain.linearRampToValueAtTime(amp,at+attack)
    level.gain.exponentialRampToValueAtTime(.00001,at+len)
    a.connect(l);l.connect(level);level.connect(dest);dest.connect(out)
    if(out===this.music){const send=c.createGain();send.gain.value=this.settings.score*.62;dest.connect(send);send.connect(this.impulse)}
    a.start(at);a.stop(at+len+.04)
  }
  private score(now:number,threat:number){
    // Sixteen-bar score with a reactive ostinato and a sparse bell melody.
    const bar=this.beat>>3,step=this.beat%8
    const seq=[[38,45,52,57,65],[34,41,48,53,62],[41,48,55,60,64],[36,43,50,55,62],[38,45,53,60,64],[34,41,48,53,57],[31,38,45,53,62],[36,43,50,55,59]]
    const chord=seq[bar%seq.length]
    const len=.417
    if(step===0){
      this.note(chord[0]-12,now,6.3,.134,1.2)
      chord.forEach((n,i)=>{
        this.note(n,now+i*.047,len*17,.053-i*.005,1.324+i*.074,'triangle',this.music,-4)
        this.note(n,now+i*.074,len*16,.047-i*.004,1.187+i*.046,'sine',this.music,5)
      })
    }
    if((step===1&&bar%2===0)||(step===4&&bar%3!==0)||step===6&&bar%4===0){
      const note=chord[step===6?4:step===1?3:2]+12
      this.note(note,now,3.81,.047,.033)
      this.note(note+12,now+.007,1.33,.012,.009)
      this.note(note,now+.63,2.12,.014,.011)
    }
    if(threat>.08){
      const n=chord[[0,1,2,1,3,1,2,1][step]]
      this.note(n,now,len*1.64,.085*threat,.021,'triangle')
      this.note(n+12,now+.208,len*.96,.047*threat,.014,'triangle')
      if(step%2===0){
        const c=this.ctx!,a=c.createOscillator(),v=c.createGain()
        a.frequency.setValueAtTime(136,now);a.frequency.exponentialRampToValueAtTime(31,now+.21)
        v.gain.setValueAtTime(.178*threat,now);v.gain.exponentialRampToValueAtTime(.00001,now+.463)
        a.connect(v);v.connect(this.music);a.start(now);a.stop(now+.47)
      }
    }
    this.beat++
  }
  update(g:Game|undefined,dt:number,live:boolean){
    const c=this.ctx
    if(!this.initialized||!c||c.state==='suspended')return
    const t=c.currentTime
    this.scoreState=damp(this.scoreState,g&&live&&g.underFire?1:0,1.7,dt)
    if(this.nextBeat<t-.47)this.nextBeat=t+.05
    while(this.nextBeat<t+.543){
      if(this.settings.score>.001)this.score(this.nextBeat,this.scoreState)
      this.nextBeat+=.417
    }
    this.envTimer-=dt
    if(this.envTimer>0)return
    this.envTimer=.082
    const p=g?.p
    if(g){this.listener.copy(g.camera.pos);this.yaw=g.p.yaw}
    const fade=live&&p?1:.16
    const storm=g?.weather.storm||0
    this.wind.gain.gain.setTargetAtTime(fade*(.118+.068*sin(t*.41)+storm*.342),t,.49)
    this.rain.gain.gain.setTargetAtTime(fade*storm*.196,t,.22)
    this.waves.gain.gain.setTargetAtTime(p?fade*clamp((16-p.pos.y)/15)*(.124+.053*sin(t*1.46)):0,t,.24)
    this.drive.frequency.setTargetAtTime(p?53+p.engine*78+p.speed*.863:66,t,.087)
    this.driveLevel.gain.setTargetAtTime(p&&p.riding&&live?.044+p.engine*.052:0,t,.109)
    this.driveNoise.gain.gain.setTargetAtTime(p&&live?p.jet*.264+p.engine*.218+clamp(p.speed/37)*.069:0,t,.127)
    if(t>this.chirp&&live&&g&&!g.underFire){
      this.chirp=t+7+this.random()*14
      this.sound('call',undefined,.6+this.random()*.64,.39)
    }
  }
  cue(s:Signal){
    if(s.type==='sound')this.sound(s.name,s.pos,s.pitch,s.volume)
    if(s.type==='radio'||s.type==='dialogue')this.sound('ready',undefined,s.type==='dialogue'?1.04:1.17,.77,true)
  }
}
