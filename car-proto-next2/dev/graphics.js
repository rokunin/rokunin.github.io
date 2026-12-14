import {createGraphics as wet} from '../../car-proto-next/src/render/graphics.ts';
import {GS} from '../../car-proto-next/src/game/state.ts';
import {createPanel,rainSettings} from './settings.js';
import {wasteland} from './world.js';
import {rally,tyreWake} from './rally.js';
import {comic} from './comic.js';

export function createGraphics(game,ground,sky,rim,finishes){
  if(!GS.composer||game.HX?.classic)return ()=>{};
  const updateWet=wet(game,ground,sky,rim,finishes);
  const world=wasteland(game,ground);
  const inks=comic(game,sky,rim,world.stone,finishes);
  const paint=rally(game,finishes),wake=tyreWake(game);
  let mode;
  createPanel(game.COARSE,({look,rain,desert})=>{
    if(mode==='rain'&&look!=='rain')rainSettings({...rain,enabled:false});
    if(look==='desert'||mode==='desert'||!mode){
      const on=look==='desert';
      GS.dryWash=on;
      world.apply(on,desert);
      paint(on&&desert.paint);
      wake.apply(on,desert);
      inks.apply(on,desert);
    }
    if(look==='rain')rainSettings({...rain,enabled:true});
    mode=look;
  });
  return function updateGraphics(){
    if(mode==='rain')updateWet();
    if(mode==='desert'){world.update();inks.update();wake.update();}
  };
}
