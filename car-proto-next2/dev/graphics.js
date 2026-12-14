import {createGraphics as wet} from '../../car-proto-next/src/render/graphics.ts';
import {GS} from '../../car-proto-next/src/game/state.ts';
import {createPanel,rainSettings} from './settings.js';
import {wasteland} from './world.js';
import {rally,tyreWake} from './rally.js';
import {comic} from './comic.js';
import {display} from './display.js';

export function createGraphics(game,ground,sky,rim,finishes){
  if(!GS.composer)return ()=>{};
  // Use the car-proto 134 light response, including its non-HDR fallback.
  // Lab 03 sets its own bloom and hue on every change of settings.
  const bloom=GS.bloomPass, grade=GS.gradePass.uniforms;
  const {strength,radius,threshold}=bloom;
  function restoreGlow(desert=false){
    // Sunlit sand needs less spill around the same bright core.
    Object.assign(bloom,{strength:desert ? .27 : strength,radius,threshold});
    bloom.highPassUniforms.glowMax.value=0;
    bloom.highPassUniforms.smoothWidth.value=.01;
    grade.hueKeep.value=0;
  }
  restoreGlow();
  if(game.HX?.classic)return ()=>{};
  const updateWet=wet(game,ground,sky,rim,finishes);
  const world=wasteland(game,ground);
  const inks=comic(game,sky,rim,world.stone,finishes);
  const paint=rally(game,finishes),wake=tyreWake(game);
  let mode;
  GS.frameScenery=world.visibility.update;
  createPanel(game.COARSE,state=>{
    GS.nextScreen??=display(game);
    GS.nextScreen.apply(state);
    const {look,rain,desert}=state;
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
    restoreGlow(look==='desert');
    world.visibility.configure(look==='desert',look==='rain'&&rain.wet&&rain.mirror);
    mode=look;
  });
  return function updateGraphics(){
    world.visibility.update();
    if(mode==='rain')updateWet();
    if(mode==='desert'){world.update();inks.update();wake.update();}
  };
}
