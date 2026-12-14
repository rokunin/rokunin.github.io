// Nearest known objective. For diagnosis only, this driver knows the map.
d.enableTouch();
window.__hx.fixed=1/30;
const c=d.car, distance=a=>Math.hypot((a.pos||a).x-c.pos.x,(a.pos||a).z-c.pos.z);
const near=list=>list.slice().sort((x,y)=>distance(x)-distance(y))[0];
function steer(o,r=0) {
  if(!o){d.touch.move.mag=0;return;}
  const t=o.pos||o,x=t.x-c.pos.x,z=t.z-c.pos.z,L=Math.hypot(x,z)||.01;
  let dx=x,dz=z;
  if(r&&L<r*1.6){
    const k=Math.max(-1.5,Math.min(1.5,(L-r)/6));dx=x*k+z;dz=z*k-x;
  }
  const sx=dx-dz,sy=(dx+dz)/Math.sqrt(3),h=Math.hypot(sx,sy)||1;
  Object.assign(d.touch.move,{x:sx/h,y:sy/h,mag:r?1:Math.max(.35,Math.min(1,L/16)),id:999});
}
let frames=0,stuck=0,last='';
window.drive=seconds=>{
  const rows=[];
  for(let i=0;i<30*seconds && d.boss.state!=='dead';i++){
    const live=d.swarm.filter(m=>!m.dead),phase=d.PH.i;
    const ped=near(d.pedestals.filter(p=>p.state!=='gone'));
    const drop=near(d.pickups.filter(p=>p.own)),marked=near(live.filter(m=>m.wbLoot));
    const a=near(d.altars.filter(a=>!a.done)),count=d.cart.riders.length;
    const ch=near(d.chubs.filter(z=>!z.dead&&!['cart','arc','perch','sacrifice','captive'].includes(z.state)))
       ||near(d.chubs.filter(z=>z.state==='perch'));
    let stop=false;
    if(phase===4) {
      const idle=d.boss.state==='idle';
      const x=c.pos.x<d.ROOM_X1-21&&Math.abs(c.pos.z)>10?d.ROOM_X1-20:d.ROOM_X1+28;
      steer(idle?{x,z:0}:d.BOSS_POS,idle?0:12);
    } else if(phase===3) {
      const f=near(live.filter(m=>m.hell));steer(f||{x:0,z:0},f?10:26);
    } else if(ped && !count) steer(ped,['rising','sealed'].includes(ped.state)?10:0);
    else if(drop && !count) steer(drop);
    else if(marked && !count && !d.kit().every(t=>d.abilities[t])) steer(marked,10);
    else if(a && phase>0){
      const del=count>=5-a.n-a.pending||count>0&&distance(a)<12||d.carBub.t>=0;
      stop=del&&distance(a)<8.7;
      if(stop){steer(null);if(d.carBub.t<0)document.querySelector('#unload').click();}
      else{
        steer(del?a:ch);
        if(del&&distance(a)<19)d.touch.move.mag=.33;
        if(!del&&ch&&distance(ch)<9)d.touch.move.mag=.38;
      }
    } else steer(null);
    if(!stop&&Math.abs(c.speed)<2)stuck++;else stuck=0;
    if(!stop&&!c.airborne&&(stuck>18||live.filter(m=>distance(m)<11).length>2||phase===4&&frames%70===0))d.jump();
    if(frames%90===0&&phase>0){
      d.special();
      for(const k of d.W_GEAR)if(d.gems>=30)
        document.querySelector('.wslot .up[data-k="'+k+'"]')?.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true}));
      for(const t of ['jump','drill','decoy'])d.upgradeAb(t);
    }
    __step();frames++;
    const guns=d.W_GEAR.map(k=>d.weapons[k]).join(''),fed=d.altars.map(a=>a.n).join('');
    const row=[+(frames/30).toFixed(1),d.PH.i,guns,fed,d.PH.wv,d.waves.size,
      live.length,live.filter(m=>distance(m)<30).length,live.filter(m=>m.rig).length,
      Math.round(c.hp),d.cart.riders.length,d.eaten,d.boss.state,Math.round(d.boss.dealt)];
    const s=[...row.slice(1,5),row[8],c.alive,row[12]].join('/');
    if(last!==s||frames%450===0)rows.push(row);
    last=s;
  }
  return [rows,d.boss.state==='dead'];
};
return 'Build '+d.BUILD+' • s phase guns altars wave pack live nearby logs hp cargo eaten boss damage';
