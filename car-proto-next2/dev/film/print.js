// The same ink and cutouts are used for signs, road paint and the tutorial stamp.
import {T,rng} from '../../../car-proto-next/dev/lab4/kit.js';
export const ink='#231828',paper='#fff1bc',red='#ff4221',aqua='#60edff',gold='#ffbb27';
export function mkCanvas(w,h=w){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
export function srgbTex(cv){const m=new T.CanvasTexture(cv);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;return m}
const tau=2*Math.PI;
function poly(c,color,points){
  c.fillStyle=color;c.beginPath();for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);c.closePath();c.fill();
}
function circle(c,x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
function line(c,color,w,...points){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);c.stroke();
}
function at(c,x,y,r,scale,fn){
  c.save();c.translate(x,y);c.rotate(r);c.scale(scale,scale);fn(c);c.restore();
}
export function type(c,s,x,y,w,h,color,back='',font='Londrina'){
  c.save();c.font='200px '+font;c.textAlign='center';c.textBaseline='alphabetic';c.lineJoin='round';
  const m=c.measureText(s),cap=m.actualBoundingBoxAscent,d=m.actualBoundingBoxDescent;
  c.translate(x,y);c.scale(w/m.width,h/(cap+d));
  if(back){c.strokeStyle=back;c.lineWidth=16;c.strokeText(s,0,(cap-d)/2)}
  c.fillStyle=color;c.fillText(s,0,(cap-d)/2);c.restore();
}
function scuff(c,n,rnd){
  const {width:w,height:h}=c.canvas;
  c.save();c.globalCompositeOperation='destination-out';
  for(let i=0;i<n;i++){
    const x=rnd(0,w),y=rnd(0,h),s=rnd(1,5);
    c.globalAlpha=rnd(.16,.88);
    c.fillRect(x,y,s*(i%43?1:13),s*.68);
    if(!(i%27))for(let j=0;j<20;j++)c.fillRect(x+rnd(-14,28),y+rnd(-6,8),rnd(1,5),rnd(1,4));
  }c.restore()
}
function swash(c,x,y,w,h,color){
  const r=rng(731+Math.floor(w));c.fillStyle=color;c.fillRect(x+32,y,w-64,h);
  for(let i=0;i<h;i+=3)c.fillRect(x+r(0,33),y+i,w-r(34,68),r(4,11));
  for(let i=0;i<130;i++)c.fillRect(x+(i%2?w-24:0)+r(-30,60),y+r(0,h),r(2,8),r(1,6))
}
function paw(c){
  circle(c,0,9,15,aqua);for(let i=-1;i<=1;i++)circle(c,18*i,-12+5*Math.abs(i),7,aqua);
}
export function chub(c,col=paper,bg=ink){
  for(const a of [-1,0,1])line(c,col,6,a*7,-20,a*19,-47);
  circle(c,0,0,36,col);
  for(const a of [-1,1]){circle(c,14*a,-6,12,bg);circle(c,14*a,-6,6,col)}
  circle(c,0,15,7,bg)
}
function star(c,x,y,r,color,n=12){
  const pts=[];for(let i=0;i<n*2;i++){const a=i*tau/(n*2),s=r*(i%2?.54:1+(i%3)*.14);pts.push(x+Math.cos(a)*s,y+Math.sin(a)*s)}
  poly(c,color,pts)
}
function buggy(c){
  poly(c,paper,[-107,-28,-72,-28,-41,-81,24,-81,64,-28,99,-20,113,9,97,24,-102,24]);
  poly(c,ink,[-55,-30,-32,-69,-7,-69,-7,-30]);
  poly(c,ink,[4,-30,4,-69,20,-69,48,-30]);
  for(const x of [-65,69]){
    circle(c,x,23,36,ink);circle(c,x,23,28,paper);circle(c,x,23,13,ink);
  }
  for(let i=0;i<3;i++)line(c,gold,7,-126,-26+i*19,-162+i*13,-26+i*19)
}
function payload(c){
  circle(c,0,0,38,aqua);circle(c,-11,-10,11,ink);
  line(c,aqua,12,0,-29,0,-51,18,-61);star(c,24,-65,13,red,6)
}
function arrows(c){
  for(let i=0;i<2;i++)poly(c,red,[i*43-46,-47,i*43-16,-47,i*43+20,0,i*43-16,47,i*43-46,47,i*43-9,0])
}
function bars(c,x,y,n,pitch,s,h,color){
  for(let i=0;i<n;i++,x+=pitch)poly(c,color,[x,y,x+s,y,x+s-h*.4,y+h,x-h*.4,y+h])
}
export function art(w,h,draw,damage=0){
  const cv=mkCanvas(w,h),c=cv.getContext('2d'); c.lineJoin='round';c.lineCap='round';
  draw(c);if(damage)scuff(c,damage,rng(12345));return srgbTex(cv)
}
export function tutorial(){
  return art(1536,768,c=>{
    at(c,768,376,-.025,1,c=>{
      swash(c,-737,-316,1474,630,'#113039');
      bars(c,-656,-256,4,42,24,80,paper);bars(c,533,-256,4,42,24,80,paper);
      type(c,'BOMB VOYAGE!',0,-221,960,158,'#ff7843');
      line(c,paper,5,-654,-112,654,-112);
      for(const [x,n] of [[-447,1],[0,2],[450,3]]){circle(c,x-167,-42,37,paper);type(c,String(n),x-167,-42,31,51,ink)}
      at(c,-474,124,0,1.08,buggy);at(c,-322,117,0,1.06,payload);
      at(c,-211,80,0,1,arrows);at(c,237,80,0,1,arrows);
      at(c,-18,57,-.32,1,buggy);at(c,94,-14,0,.78,payload);
      c.fillStyle=aqua;c.beginPath();c.roundRect(-141,142,282,95,16);c.fill();
      type(c,'SPACE',0,188,228,67,ink);
      star(c,465,52,119,red);star(c,465,52,83,gold);
      line(c,paper,24,465,113,465,211);
      for(const a of [-1,1])at(c,465+a*99,159,-a*.26,1,c=>{
        line(c,paper,28,-79,0,79,0);
        for(let x=-56;x<=58;x+=39)poly(c,paper,[x-9,-10,x,-46,x+9,-10])
      });
      line(c,paper,6,-653,260,652,260);
    });
  },5200);
}
export function cloth(kind){
  return art(1536,640,c=>{
    swash(c,10,28,1516,574,ink);
    swash(c,19,53,1493,528,kind===1?'#bd230f':paper);
    for(const y of [65,550])bars(c,50,y,44,33,18,20,ink);
    if(kind===0){
      type(c,'DO NOT FEED',769,219,1270,192,ink);
      type(c,'THE LOCALS',765,422,1250,176,ink);
      line(c,red,36,369,297,815,100);line(c,red,23,410,111,799,303);
      at(c,1430,410,.4,1.45,paw);
    }else{
      type(c,'THEY',761,178,480,149,paper,ink);
      for(const x of [342,1189])at(c,x,188,0,1.55,c=>chub(c,paper,'#b62316'));
      type(c,'VOLUNTEERED!',767,366,1348,209,paper,ink);
      at(c,845,519,-.105,1,c=>type(c,"NO WE DIDN’T!",0,0,914,163,aqua,ink,'Caveat'));
      at(c,293,512,-.6,1.5,paw);at(c,1374,456,.5,1.7,paw);
      line(c,aqua,9,471,621,1294,526);
    }
    for(const x of [72,1460])for(const y of [94,548]){circle(c,x,y,15,ink);circle(c,x,y,9,'#876850')}
  },4200)
}
export const marks={
  direction:()=>art(768,320,c=>{
    for(const i of [0,1,2])at(c,165+210*i,160,0,2.4,c=>{
      poly(c,paper,[-43,-52,0,-52,43,0,0,52,-43,52,0,0])
    })
  },2600),
  folk:()=>art(768,384,c=>{
    at(c,154,199,-.12,3.8,chub);at(c,495,180,0,3.1,arrows)
  },1900),
  circle:()=>art(1536,1536,c=>{
    c.translate(768,768);
    for(const [r,w,col] of [[667,32,red],[703,8,paper],[535,12,paper],[363,13,red]]){
      c.beginPath();c.arc(0,0,r,0,tau);c.lineWidth=w;c.strokeStyle=col;c.stroke()
    }
    for(let i=0;i<60;i++)at(c,0,0,tau*i/60,1,c=>line(c,paper,9,0,552,0,i%3?578:636));
    for(let i=0;i<5;i++)at(c,0,0,tau*i/5,1,c=>{
      circle(c,0,504,119,ink);circle(c,0,504,106,red);circle(c,0,504,94,ink);
      at(c,0,513,Math.PI,1.65,chub);poly(c,paper,[-51,390,0,321,51,390])
    })
  },9800),
  target:()=>art(384,384,c=>{
    for(let i=0;i<4;i++)at(c,192,192,i*Math.PI/2,1,c=>{
      line(c,paper,16,63,135,135,135,135,63);
      line(c,gold,10,0,119,0,164)
    });circle(c,192,192,10,red)
  }),
  key:()=>art(160,160,c=>{
    for(const [r,col] of [[77,ink],[68,paper],[59,ink]])circle(c,80,80,r,col);
    type(c,'E',80,80,54,81,paper);
  }),
  logo:()=>art(1536,730,c=>{
    swash(c,35,100,1466,489,ink);swash(c,155,506,1237,181,red);
    type(c,'CHUBZ',758,280,1304,446,paper,ink);
    type(c,'W A S T E L A N D',765,590,1044,128,ink);
  },3400)
};

// A worn two-ink rubber seal. The ink sits directly on the road, including
// the gaps in the letters, wheels and hatch marks.
export function imprint(){
  return art(1024,1024,c=>{
    c.translate(512,512);
    const bone='#fff0bb',pigment='#541c29';
    function ring(r,w,col){
      c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
    }
    ring(476,33,pigment);ring(476,19,bone);ring(440,8,bone);
    const label='BOMB VOYAGE!';
    for(let i=0;i<label.length;i++){
      if(label[i]===' ')continue;
      const a=(i-(label.length-1)/2)*.212;
      at(c,Math.sin(a)*355,-Math.cos(a)*355,a,1,c=>{
        type(c,label[i],0,0,label[i]==='!'?27:62,119,bone,pigment);
      });
    }
    for(const s of [-1,1]){
      star(c,385*s,-54,36,bone,5);
      for(let j=0;j<3;j++)line(c,bone,16,s*239,185+j*33,s*(340-22*j),185+j*33);
    }
    at(c,-182,56,-.39,1.35,buggy);
    c.strokeStyle=bone;c.lineWidth=19;c.setLineDash([19,37]);
    c.beginPath();c.moveTo(-235,-100);c.quadraticCurveTo(-20,-339,199,-74);c.stroke();c.setLineDash([]);
    at(c,-30,-155,.18,1.85,payload);
    poly(c,bone,[143,-55,227,-27,220,-120]);
    star(c,233,50,91,pigment,9);star(c,233,50,69,bone,9);
    line(c,pigment,49,116,124,340,124);line(c,bone,28,116,124,340,124);
    for(const x of [136,184,282,329])poly(c,bone,[x-9,115,x,76,x+9,115]);
    c.fillStyle=pigment;c.beginPath();c.roundRect(-213,158,426,149,32);c.fill();
    c.strokeStyle=bone;c.lineWidth=15;c.stroke();
    type(c,'SPACE',0,230,340,100,bone);
    star(c,0,368,38,bone,5);
    for(const s of [-1,1])line(c,bone,14,66*s,363,157*s,345);
  },9900);
}
