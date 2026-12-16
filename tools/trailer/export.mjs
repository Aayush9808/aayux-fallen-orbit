import {execFileSync,spawn} from 'node:child_process'
import {readFileSync,renameSync,statSync,mkdirSync} from 'node:fs'
import {once} from 'node:events'
import assert from 'node:assert/strict'
const root='.work/film/'
const edit=JSON.parse(readFileSync(root+'edit.json'))
const frames=edit.reduce((n,s)=>n+s.frames,0)
assert.equal(statSync(root+'mix.f32').size,frames/30*48000*8)
mkdirSync('media',{recursive:true})
async function encode(orientation,suffix){
  const file='AAYUX-Fallen-Orbit-'+suffix+'.mp4'
  const out=root+file
  const cmd=spawn('ffmpeg',[
    '-v','error','-nostdin','-y','-framerate','30','-start_number','0','-i',root+orientation+'/%04d.jpg',
    '-f','f32le','-ar','48000','-ac','2','-i',root+'mix.f32',
    '-map','0:v:0','-map','1:a:0',
    '-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=lanczos+accurate_rnd,format=yuv420p,setsar=1',
    '-c:v','libx264','-threads','4','-preset','fast','-crf','16','-maxrate','13800k','-bufsize','22000k',
    '-profile:v','high','-level:v','4.1','-g','60','-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709',
    '-force_key_frames',edit.map(s=>s.start/30).join(','),
    '-af','highpass=f=26,volume=2.45dB,alimiter=limit=0.81:attack=5:release=85:level=false:latency=true',
    '-c:a','aac','-ar','48000','-b:a','192k','-t',String(frames/30),'-movflags','+faststart',
    '-metadata','title=AAYUX: Fallen Orbit | Gameplay Trailer',
    '-metadata','artist=Aayush Kumar Shrivastav','-metadata','comment=Captured in AAYUX: Fallen Orbit. Original music and sound design.',
    out
  ],{stdio:'inherit'})
  const [rc]=await once(cmd,'exit')
  assert.equal(rc,0)
  const meta=JSON.parse(execFileSync('ffprobe',['-v','error','-show_format','-show_streams','-of','json',out]))
  const [v,a]=meta.streams
  assert.equal(v.codec_name,'h264');assert.equal(a.codec_name,'aac')
  assert.equal(Number(v.nb_frames),frames);assert.equal(v.avg_frame_rate,'30/1')
  assert.equal(v.pix_fmt,'yuv420p');assert.equal(a.channels,2)
  assert.ok(Math.abs(Number(a.duration)-frames/30)<.04)
  renameSync(out,'media/'+file)
  console.log(file,v.width,v.height,v.nb_frames,a.duration,meta.format.size)
}
await Promise.all([encode('wide','Gameplay'),encode('feed','Feed')])
