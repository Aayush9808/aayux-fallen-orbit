// Original 120 BPM score and a second pass of sound design locked to the
// actual simulation event log. All instruments are synthesised offline.
import fs from 'node:fs'
const path='.work/film/'
const edit=JSON.parse(fs.readFileSync(path+'edit.json'))
const rate=48000,duration=edit.reduce((n,s)=>n+s.frames,0)/30,N=duration*rate
const left=new Float32Array(N),right=new Float32Array(N),auxL=new Float32Array(N),auxR=new Float32Array(N)
const {PI,sin,cos,pow,exp,tanh,abs,sqrt,min,max}=Math
const hz=n=>440*pow(2,(n-69)/12),tau=PI*2,limit=x=>max(0,min(1,x))
const ease=x=>{x=limit(x);return x*x*(3-2*x)}
let seed=54891
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1}
function play(time,len,vol,pan,send,sample){
  const start=Math.round(time*rate),stop=min(N,start+Math.round(len*rate))
  const l=vol*sqrt(1-pan),r=vol*sqrt(1+pan)
  for(let i=max(0,start);i<stop;i++){
    const t=(i-start)/rate,s=sample(t,t/len)*limit((stop-i)/400)
    left[i]+=l*s;right[i]+=r*s
    if(send){auxL[i]+=l*send*s;auxR[i]+=r*send*s}
  }
}
// Wide, slowly beating strings with a soft brass harmonic in the low voices.
function string(t,n,len,vol,attack=.57,release=.79){
  for(const dir of [-1,1]){
    const f=hz(n)*tau*(1+dir*.0027),a=rand()*PI,b=rand()*PI
    play(t,len+release,vol*.62,dir*.78,.54,(s,u)=>{
      const env=ease(s/attack)*ease((len+release-s)/release)
      const p=f*s+.13*sin(3*s+a)+.42*sin(.77*s+b)
      return env*(.87+.125*sin(3.28*s+b))*(sin(p+a)+.34*sin(2*p+.2*sin(s*2))+.18*sin(3*p+b)+.09*sin(5*p+a)+.038*sin(7*p))
    })
  }
}
function bell(t,n,vol,pan=0,len=3){
  const f=hz(n)*tau
  play(t,len,vol,pan,.87,(s,u)=>{
    const p=f*s
    const tone=sin(p+.61*exp(-5*s)*sin(p*2.002))+.49*sin(p*1.0028)+.24*sin(2.003*p)*exp(-2.67*s)
    return ease(s/.011)*exp(-4.4*u)*(tone+.24*sin(4.09*p)*exp(-6*s)+.07*sin(6.61*p)*exp(-9*s))
  })
}
function arp(t,n,vol,pan,span=.53){
  const f=hz(n)*tau
  play(t,span,vol,pan,.55,(s,u)=>{
    const p=f*s
    return ease(s/.005)*exp(-6*u)*(sin(p+.32*sin(2.006*p)*exp(-12*s))+.3*sin(2.006*p)+.13*sin(3.001*p)+.042*sin(5.99*p))
  })
}
function low(t,n,len,vol){
  const f=hz(n)*tau
  play(t,len,vol,0,.055,(s,u)=>{
    const p=s*f+.55*(1-exp(-42*s))
    return ease(s/.022)*ease((1-u)*5)*(.59+.41*exp(-4*u))*tanh(1.34*sin(p)+.48*sin(2*p)+.245*sin(3*p+.2)+.146*exp(-3*u)*sin(5*p))
  })
}
function air(t,len,vol,pan,send,band,shape){
  let a=0,b=0
  play(t,len,vol,pan,send,(s,u)=>{
    a+=(rand()-a)*band;b+=(a-b)*band*.141
    return (a-b)/sqrt(band)*shape(s,u)
  })
}
function surge(t,len,v,pan=0){
  for(const d of [-1,1]){
    air(t-len,len+.95,v*.46,pan+d*.44,.57,.047,(s,u)=>s<len?pow(s/len,2.32):exp(-5.8*(s-len)))
    air(t-len,len+.38,v*.11,d*.76,.4,.34,(s,u)=>s<len?pow(s/len,4):exp(-14*(s-len)))
  }
  play(t-len,len,v*.23,0,.67,(s,u)=>u*u*ease((1-u)*34)*sin(tau*(50+133*u*u)*s))
}
function drum(t,vol,pitch=1,pan=0,size=1){
  play(t,.95*size,vol,pan,.32,(s,u)=>{
    const x=s*pitch,p=tau*(48*x+.95*(1-exp(-87*x))+.75*(1-exp(-12*x)))
    return ease(s/.002)*exp(-5.47*u)*(tanh(1.37*sin(p)+.231*sin(2*p+.3))+.25*sin(1.51*p)*exp(-6*u))
  })
  air(t,.093,vol*.24,pan,.23,.38,(s,u)=>exp(-6*u))
}
function slam(t,vol,boom=1){
  drum(t,vol,boom,0,1.49)
  drum(t+.036,vol*.48,boom*1.419,-.3,1.23)
  air(t,1.88,vol*.48,.07,.65,.034,(s,u)=>ease(s/.009)*exp(-6*u))
  air(t+.02,1.242,vol*.172,.25,.82,.36,(s,u)=>exp(-8*u))
  play(t,2.36,vol*.58,0,.16,(s,u)=>ease(s/.019)*exp(-4.61*u)*sin(tau*boom*(31*s+2.79*(1-exp(-6*s)))))
}
function crack(t,v){
  play(t,.35,v*.63,0,.55,(s,u)=>ease(s/.003)*exp(-7*u)*sin(tau*(152*s+.6*(1-exp(-53*s)))))
  for(const d of [-1,1]){
    air(t+.004+d*.002,.285,v*.51,.39*d,.58,.44,(s,u)=>exp(-5*u))
    air(t,.112,v*.33,d*.14,.4,.12,(s,u)=>exp(-7*u))
  }
}
function jet(t,len,v){
  for(const d of [-1,1]){
    air(t,len,v*.46,d*.76,.25,.069,(s,u)=>ease(s/.29)*ease((len-s)/.3)*(.7+.31*sin(3.5*s+d)))
    air(t,len,v*.17,d*.49,.38,.41,(s,u)=>ease(s/.12)*ease((len-s)/.6)*(.68+.3*sin(2.81*s+d)))
    play(t,len,v*.29,d*.55,.35,(s,u)=>{
      const p=tau*(s*76-2.7*(1-exp(-23*s))+sin(s*1.71)*1.83)*(.994+d*.004)
      return ease(s/.14)*ease((len-s)/.5)*(sin(p)+.5*sin(2.01*p)+.22*sin(5*p))
    })
  }
}
const chords={
 f:[30,42,49,54,57,61,68], d:[26,45,50,54,57,61,66],
 a:[33,45,52,57,61,64,71], e:[28,40,47,52,56,59,66],
 b:[35,42,47,50,54,59,64], s:[25,44,49,54,56,61,68]
}
const sequence='ffdaedfaedbdeebsdfaa'
const peaks=[.95,.78,.79,.7,.53,.62,.91,.94,.88,.87,.92,1,.83,.66,.36,.75,.76,.72,1.07,.7]
for(let bar=0;bar<20;bar++){
  const t=bar*2,chord=chords[sequence[bar]],drive=(bar>=6&&bar<=13||bar>=16&&bar<18),v=peaks[bar]
  for(let j=1;j<chord.length;j++){
    if(sequence[bar]===sequence[bar-1])continue
    const hold=sequence[bar]===sequence[bar+1]?4:2
    string(t-.14,chord[j],hold,.039*v*(j===6?.47:1),drive?.39:.61,.97)
  }
  if(!drive){
    low(t,chord[0],1.933,.154*v)
    continue
  }
  // The bass pulse leaves a gap on the first beat for the impact.
  for(const [i,at] of [0,.375,.75,1,1.5,1.75].entries()){
    low(t+at+.018,chord[0]+(i===2||i===5?12:0),i<2||i===3?.338:.214,v*(i%2?.118:.145))
  }
  for(let i=0;i<8;i++){
    const at=t+i*.25
    arp(at,chord[[1,3,2,5,2,3,4,2][i]]+12,.037*(i%2?.78:1),i%2?.31:-.31,.53)
    if(bar>=7&&bar!==13)air(at,.14,.018*(i%2?1.2:.49),i%2?-.37:.41,.38,.85,(s,u)=>exp(-6*u))
  }
  drum(t,.219,1,0,.6);drum(t+.77,.127,1.19,.1,.5)
  drum(t+1.481,.153,1.52,-.19,.43);crack(t+1,.137)
}
for(const [t,n,v] of [[.045,73,.083],[.775,68,.052],[1.28,76,.065],[2.5,73,.062],[3.51,80,.061],[4.32,78,.052],[5.025,73,.052],[6,76,.063],[7.48,71,.06],[8.48,68,.048],[10,69,.052],[11.01,73,.039],[12,78,.064],[13,73,.039],[14.025,76,.059],[15.515,80,.064],[16,78,.058],[17.04,73,.044],[18,69,.06],[20,71,.058],[20.75,73,.041],[21.47,74,.052],[22,78,.049],[23.04,81,.064],[24.02,80,.048],[26,76,.052],[28.04,83,.052],[28.78,78,.038],[29.51,73,.032],[32,78,.053],[33.47,76,.063],[34.54,73,.067],[36.04,76,.084],[36.81,73,.063],[37.56,81,.071],[38.05,80,.032]]){
  bell(t,n,v,.33*rand(),t>=36?3.87:2.76)
}
for(let i=0;i<16;i++){
  const t=8+i*.25
  arp(t,[59,64,68,71,64,68,71,76,62,66,69,73,66,69,73,78][i],.015+i*.0019,.33*sin(i),.7)
}
for(const [t,len,vol] of [[3.33,.84,.086],[6,1.12,.062],[11.96,2.07,.136],[15,.51,.071],[18,.65,.069],[20,.584,.068],[22,.4,.068],[23.5,.96,.082],[26.57,.52,.042],[29.98,1.48,.117],[32,1.16,.076],[35.95,1.77,.173]])surge(t,len,vol)
for(const [t,vol,p] of [[0,.23,.97],[3.36,.21,1.23],[6,.16,1.17],[12,.28,.92],[18,.17,1.18],[20,.158,1.3],[23.5,.184,1],[30,.34,.91],[32,.2,1.09],[34,.15,1],[36,.32,1.139]])slam(t,vol,p)
for(const t of [30,31,31.49,31.74,35,35.265,35.5])drum(t,.149+t%1*.026,1.54+rand()*.33,rand()*.4,.87)
// Air, rain, boost, and the lower register of the guardian.
for(const d of [-1,1]){
  air(0,11.9,.027,d*.81,.27,.062,(s,u)=>(.7+.24*sin(2.2*s+d))*ease((1-u)*6))
  air(17.86,2.29,.046,d*.75,.34,.253,(s,u)=>ease(s/.23)*ease((1-u)*8))
  air(20,3.502,.03,d*.62,.42,.055,(s,u)=>sin(PI*u))
  play(29.91,2.72,.073,d*.45,.44,(s,u)=>{
    const p=tau*(s*(51+d*.32)+3*(1-exp(-12*s))+.23*sin(s*2.3))
    return ease(s/.15)*ease((1-u)*3)*(tanh(sin(p)*2.17+sin(1.497*p))+.19*sin(7*p))
  })
}
jet(3.36,2.89,.094);jet(11.83,3.98,.106);jet(14.89,5.22,.078);jet(33.37,2.33,.08)
const prior={}
for(const shot of edit){
  const events=JSON.parse(fs.readFileSync(path+'events/'+shot.id+'.json')).sounds
  for(const [t,id,base,pitch,distance] of events){
    const v=base*min(1,20/max(1,distance))
    if(t-(prior[id]??-5)<.078)continue
    prior[id]=t
    const pan=.31*rand()
    if(['pulse','lance','hostile'].includes(id)){
      const heavy=id==='lance',foe=id==='hostile'
      const k=heavy?.137:foe?.037:.08
      const len=heavy?.378:.167
      const f=heavy?743:foe?447:1184
      play(t,len,v*k,pan,.49,(s,u)=>{
        const p=tau*pitch*(s*f*.126+f*.022*(1-exp(-47*s)))
        return ease(s/.0025)*exp(-4.4*u)*(sin(p+.62*sin(2.37*p))+.45*sin(p*.493))
      })
      air(t,len,k*.59*v,pan,.58,.57,(s,u)=>exp(-6*u))
      if(heavy)drum(t,.139,1.67,pan,.55)
    }else if(id==='explosion')slam(t,v*(shot.id==='core'?.34:.215),.94+rand()*.24)
    else if(id==='kill')air(t,.36,.044,pan,.52,.48,(s,u)=>exp(-4*u))
    else if(id==='gate'){bell(t,t<17?73:76,.074,pan,1.23);surge(t,.22,.055)}
    else if(id==='pulseScan')surge(t,.26,.062)
    else if(id==='hitShield')crack(t,.089)
    else if(id==='jump')drum(t,.094,2.7,pan,.46)
  }
}
// A diffuse stereo tail, with prime delay lengths and damped feedback.
for(const [delay,feedback,pan] of [[1553,.81,-1],[1733,.82,1],[2129,.77,-1],[2549,.763,1],[2917,.73,-1],[3011,.71,1],[3851,.686,-1],[4201,.66,1]]){
  const store=new Float32Array(delay)
  let value=0
  for(let i=0,k=0;i<N;i++,k=(k+1)%delay){
    value+=(store[k]-value)*.45
    store[k]=value*feedback+(pan<0?auxL[i]+auxR[i]*.22:auxR[i]+auxL[i]*.22)
    ;(pan<0?left:right)[i]+=value*.139
  }
}
const mix=new Float32Array(N*2)
for(let i=0;i<N;i++){
  const fade=ease(i/160)*ease((N-i)/(rate*1.12))
  mix[i*2]=fade*tanh(left[i]*1.442)
  mix[i*2+1]=fade*tanh(right[i]*1.442)
  if(!Number.isFinite(mix[i*2]+mix[i*2+1]))throw Error('Invalid audio at '+i)
}
fs.writeFileSync(path+'mix.f32',Buffer.from(mix.buffer))
console.log('Stereo mix in seconds',N/rate)
