// Run from any directory on Node 24 with ffmpeg. Bake the same sound for
// the real-time cut and the downloadable 24 fps version.
import {audioLib} from '../../../car-proto-next/src/audio/synth.ts';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {writeFileSync,mkdirSync} from 'node:fs';
const path=p=>fileURLToPath(new URL(p,import.meta.url));
const hz=44100,n=29*hz,lib=audioLib(hz),a=new Float32Array(n*2);
const read=execFileSync('ffmpeg',['-loglevel','error','-ss','2.12','-i',path('../../../car-proto-next/assets/rubber_riffs.mp3'),'-t','29','-ac','2','-ar',String(hz),'-f','f32le','pipe:1'],{maxBuffer:24e6});
const song=new Float32Array(read.buffer,read.byteOffset,read.length/4);
const clamp=x=>Math.min(1,Math.max(0,x));
const window=(t,s,e,w)=>clamp((t-s)/w)*clamp((e-t)/w);
function play(t,name,amp,rate=1,pan=0,v=0){
  const b=lib.synth(name,v),off=Math.round(t*hz),left=amp*Math.sqrt(1-pan),right=amp*Math.sqrt(1+pan);
  for(let i=off;i<n;i++){
    const p=(i-off)*rate,k=p|0;
    if(k>=b.length-1)break;
    const s=b[k]+(b[k+1]-b[k])*(p-k);
    a[i*2]+=s*left;a[i*2+1]+=s*right;
  }
}
function bed(name,volume,pitch){
  const b=lib.synth(name,0);
  let u=0;
  for(let i=0;i<n;i++){
    const t=i/hz;
    u=(u+pitch(t))%b.length;
    const s=b[u|0]*volume(t);a[2*i]+=s;a[2*i+1]+=s;
  }
}
const drive=t=>window(t,-1,3.8,1.15)+window(t,11.65,16.3,1.03)+window(t,18,22.58,1.29)+window(t,25.9,29.03,.54);
bed('engine_loop',t=>.09+.48*drive(t),t=>.95+.13*Math.sin(5*t)+1.16*drive(t)+.5*window(t,13.8,15.4,.51));
bed('wind_loop',t=>.048+.054*drive(t),()=>1);
bed('skid_loop',t=>.095*(window(t,2.4,3.38,.35)+window(t,21.7,22.42,.19)+window(t,26.06,26.73,.18)),()=>.86);
for(let i=0;i<n;i++){
  const t=i/hz;
  const duck=1-.46*(window(t,4.27,5.51,.3)+window(t,7.19,8.35,.31)+window(t,15.45,17.1,.36)+window(t,22.91,25.67,.43));
  const gain=(.8-.3*window(t,7.4,10.7,.32)-.2*window(t,17.1,19.65,.18))*duck*clamp((28.22-t)/.55);
  a[i*2]+=gain*song[i*2];a[i*2+1]+=gain*song[i*2+1]
}
play(.56,'chub',.51,.92,-.42);play(.78,'chub',.5,1.15,-.28,2);
play(3.71,'whoosh',.72,.79,.37);
play(4.09,'whoosh',.82,.54,.35,1);
play(4.66,'tent_slam',.75,.95,.25);play(4.72,'clang',.26,.68,.38);
for(let i=0;i<6;i++){
  play(5.1+.15*i,'chub',.68,1+.07*i,-.41+.11*i,i%4);
  play(5.76+.15*i,'pop',.37,.88+i*.09,.36)
}
play(6.89,'whoosh',.97,.45);
play(7.63,'slap',1.22,.71);play(7.63,'tent_slam',.77,1.16);play(7.69,'hit_wood',.66,.77);
play(7.9,'pop',.56,.91);play(8.08,'whoosh',.52,.79);
for(let i=0;i<3;i++)play(8.4+i*.29,'tick',.43,1.04+i*.28,i*.42-.42);
play(9.54,'whoosh',.6,.47,.12);play(10.82,'land',.67,.84,-.15);
play(10.9,'clang',.19,1.51,-.14);play(11.25,'whoosh',.58,.87,.24);
play(12.68,'pickup',.6,.92,-.3);play(13.13,'hit_wood',.4,.85,-.37);
play(14.03,'jump',1.17,.77,-.32);play(14.31,'whoosh',.88,.5);
play(15.35,'land',.48,.93,-.33);play(15.78,'explode',.82,1.29,.21);
play(15.8,'crate_break',.57,.79,.25);
play(16.39,'chub',.73,1.2,.06);play(16.55,'chub',.73,1.09,-.03,1);
play(17.42,'pickup',.68,1.17,-.37);play(17.62,'pickup',.6,1.52,-.37);
play(18.91,'whoosh',.65,.62);
play(20.37,'chub',.6,1.04,-.43,3);play(20.65,'chub',.48,.86,-.4,1);
play(22.27,'growl',.67,.67,.4);play(22.94,'chub',.68,1.45,-.58);
for(const [i,t] of [23.61,24.3].entries()){
  play(t,'chub',.76,1.1+.18*i,-.46,2);play(t,'whoosh',.41,.84);
  play(t+.61,'chomp',.91,.73+i*.25,.32);play(t+.67,'heal',.58,1+.3*i,.28)
}
play(25.21,'loot',.77,1.09);play(25.31,'growl',.61,1.32,.14,2);play(25.56,'pop',.54,.66);
play(26.65,'slap',.69,.67);play(26.67,'land',.53,.81);
play(27.1,'chub',.66,1.16,-.33,1);play(27.25,'chub',.62,1.27,-.23,3);
play(28.32,'whoosh',.7,1,.29);
for(let i=0;i<n;i++){
  const f=clamp(i/(hz*.05))*clamp((n-i)/(hz*.32));
  for(let c=0;c<2;c++)a[i*2+c]=.89*f*Math.tanh(1.38*a[i*2+c])
}
mkdirSync(path('../../film/'),{recursive:true});
if(process.argv[2])writeFileSync(process.argv[2],a);
execFileSync('ffmpeg',['-loglevel','error','-y','-f','f32le','-ar',String(hz),'-ac','2','-i','pipe:0','-c:a','libmp3lame','-b:a','160k',path('../../film/mix.mp3')],{input:a});
