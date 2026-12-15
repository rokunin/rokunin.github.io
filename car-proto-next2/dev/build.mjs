// Run from either side of the repository. The original source tree and its
// installed toolchain are inputs only. No copy of the game simulation.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { resolve, dirname } from 'node:path';
import { gameplay } from './overlay.mjs';
import testSeams from '../../car-proto-next/dev/harness/vite-test.js';

const here = dirname(fileURLToPath(import.meta.url));
const base = resolve(here,'../../car-proto-next');
const require = createRequire(resolve(base,'package.json'));
const { build } = require('vite');
const { viteSingleFile } = require('vite-plugin-singlefile');
const test = process.argv[2] === '--test';
const out = test ? resolve(process.argv[3] || '/tmp/chubz-next2-test') : resolve(here,'..');
const src = resolve(base,'src');
const changes = gameplay(src);
const read = f => changes.get(f) ?? readFileSync(f,'utf8');
const license = read(resolve(base,'node_modules/three/LICENSE'));
const anchor = (s,a,b) => {
  if(s.split(a).length !== 2) throw Error('Expected exactly one occurrence of '+a);
  return s.replace(a,()=>b);
};
const variant = {
  name:'chubz-next2',
  enforce:'pre',
  resolveId(id,from){
    if(from===resolve(src,'legacy.js') && id==='./next2-stage.js')return resolve(here,'stage.js');
    if(from===resolve(src,'legacy.js') && id==='./render/graphics.ts')return resolve(here,'graphics.js');
    if(from===resolve(src,'render/graphics.ts') && id==='./videoMenu.ts')return resolve(here,'settings.js');
  },
  load(id){
    if(test&&id===resolve(here,'visibility.js')){
      // Render a reference frame with every static instance for pixel tests.
      return anchor(read(id),'    cam.updateMatrixWorld(true);',`
        if(game.HX?.showAll){
          for(const p of active)p.select({intersectsBox:()=>true});
          dirty=true;return;
        }
        cam.updateMatrixWorld(true);`);
    }
    if(id===resolve(src,'legacy.js')){
      // Install before the lobby snapshots so the cards use the selected style.
      const line='const updateGraphics = createGraphics(GAME, ground, sky, rim, { paint, paint2, metal, glass });';
      let code=anchor(read(id),line,'');
      code="import {installShrines,startStage} from './next2-stage.js';\n"+code;
      code=anchor(code,'  camFocus.copy(car.pos);','  startStage(GAME);\n  camFocus.copy(car.pos);');
      const marker='// ---------- multiplayer over';
      return anchor(code,marker,line+'\n  GS.tickShrines=installShrines(GAME);\n  '+marker);
    }
    if(id===resolve(src,'game/loop.ts')){
      // Replace the one-way scale ratchet for this build only.
      const code=read(id),a=code.indexOf('  // drop render resolution'),b=code.indexOf('  return { clock, tmp,');
      if(a<0||b<=a||!code.slice(a,b).includes('function adaptQuality(raw)'))throw Error('Quality controller changed');
      let s=code.slice(0,a)+'  function adaptQuality(raw){ GS.nextScreen?.frame(raw); }\n'+code.slice(b);
      s=anchor(s,'GS.elapsed += dt;', 'if(GS.stage?.paused)return; GS.elapsed += dt;');
      s=anchor(s,'GAME.carGroup.position.set(', 'GS.stage?.drive(dt); GAME.carGroup.position.set(');
      s=anchor(s,'GAME.updateAltars(dt);','GAME.updateAltars(dt); GS.tickShrines(dt);');
      for(const call of ['GAME.updatePedestals(dt);','GAME.updateEnemies(dt);','GAME.updateAim(dt);']){
        s=anchor(s,call,'if(!GS.stage)'+call);
      }
      const phases='GAME.updatePhases(dt); GAME.updateHints(dt); GAME.updateMinimap(dt);';
      return anchor(s,phases,'if(!GS.stage){'+phases+'}');
    }
    if(id===resolve(src,'world/chubziks.ts')){
      let s=anchor(read(id),'offer.x, 7.6','offer.x, GS.rehearsal ? 13 : 11.6');
      s=anchor(s,'timerA.x, 9.2','timerA.x, 14.2');
      return anchor(s,'if (!GAME.NET.client) altarGuards','if (!GS.stage && !GAME.NET.client) altarGuards');
    }
    if(id===resolve(src,'world/finale.ts')){
      // Share the finale's meshes and sprites without running angelStart or its rewards.
      let s=anchor(read(id),'resInit = true; seedResidents();','resInit = true; if(!GS.stage)seedResidents();');
      const start=s.indexOf('    const cube = new THREE.Mesh(new THREE.BoxGeometry(S, S, S)');
      const end=s.indexOf('    const ray = new THREE.Mesh',start);
      if(start<0||end<=start)throw Error('Missing cube angel artwork');
      let art=anchor(s.slice(start,end),'i < 34;','i < eyeCount;');
      art=anchor(art,'const mkEye = open =>','if(eyeCount){ const mkEye = open =>');
      art=anchor(art,'angel.eyeMats = [eyeOpen, eyeShut];','angel.eyeMats = [eyeOpen, eyeShut]; }');
      return s.slice(0,start)+'    angelArt(GAME,angel,g,S,34);\n'+s.slice(end)+
        '\nexport function angelArt(GAME,angel,g,S,eyeCount){\n'+art+'    return {cube,face,halo};\n}\n';
    }
    if(id===resolve(base,'node_modules/three/examples/jsm/postprocessing/UnrealBloomPass.js')){
      // post.ts already restores the r128 blur and RGB sum. In r128 each of the
      // five blurred mip levels had alpha 1; their weights sum to 3 at any
      // radius. SRC_ALPHA multiplied that sum into RGB on the final add.
      // r187 uses ONE,ONE. Fold the old factor into RGB and preserve scene alpha.
      const code=anchor(read(id),'float bloomAlpha = max( bloom.r, max( bloom.g, bloom.b ) );',
        'float coverage = 3.0 * bloomStrength;');
      return anchor(code,'gl_FragColor = vec4( bloom, bloomAlpha );',
        'gl_FragColor = vec4( bloom * coverage, 0.0 );');
    }
    if(id===resolve(src,'game/shop.ts')){
      // The original cool white crosses the 1.15 HDR luma threshold at 1.25x.
      let s=anchor(read(id),'deliverBombs(rigs,dt);','if(!GS.stage)deliverBombs(rigs,dt);');
      s=anchor(s,'else bombRefill(B.by, m);','else if(!GS.stage)bombRefill(B.by, m);');
      return anchor(s,'const uswMat = GAME.glow(new THREE.MeshBasicMaterial({ color: 0xffe9b0 })',
        'const uswMat = GAME.glow(new THREE.MeshBasicMaterial({ color: 0xf6fbff })');
    }
    if(id===resolve(src,'weapons/bullets.ts')){
      // Keep solid particles in the opaque depth pass. With blending disabled,
      // zero alpha tags the fragments for the ink shader without hiding RGB.
      return anchor(read(id),'new THREE.MeshStandardMaterial({ color })',
        'new THREE.MeshStandardMaterial({ color, blending: THREE.NoBlending, opacity: 0 })');
    }
    if(id===resolve(base,'node_modules/three/examples/jsm/shaders/FXAAShader.js')){
      // Use the r128 thresholds and subpixel weight with r187's implementation.
      let code=anchor(read(id),'_ContrastThreshold = 0.0312','_ContrastThreshold = 0.0833');
      code=anchor(code,'_RelativeThreshold = 0.063','_RelativeThreshold = 0.166');
      return anchor(code,'_SubpixelBlending = 1.0','_SubpixelBlending = 0.75');
    }
    if(id===resolve(src,'net/multiplayer.ts')){
      // The source captures seven lobby thumbnails through the live camera.
      // Use a card-sized buffer even on a 4K or portrait screen.
      const start='(function howTo() {',end='GS.worldRnd = GAME.trueRandom;';
      const feed='if (GAME.altars[0]) shot(c4, GAME.altars[0].x, 2.6, GAME.altars[0].z, 5.5);';
      let code=anchor(read(id),feed,`if (GAME.altars[0]) {
        const a=GAME.altars[0], saved=a.g.visible;
        try { a.g.visible=true; GS.tickShrines(0); shot(c4,a.x,4.2,a.z,7.3); }
        finally { a.g.visible=saved; }
      }`);
      code=anchor(code,'const r = window.claude ?', 'if(GS.rehearsal)return; const r = window.claude ?');
      code=anchor(code,'const box = document.getElementById(\'how\');', "if(GS.rehearsal)return; const box = document.getElementById('how');");
      // Thumbnails use their own orthographic cameras, independent of the driver.
      for(const saved of ['keep','keepCam']){
        const call='rp.camera = cam; GS.composer.render(); rp.camera = '+saved+';';
        code=anchor(code,call,'GS.frameScenery?.(cam); '+call);
      }
      code=anchor(code,start,`const resizeCards=(w,h)=>{
        GAME.renderer.setSize(w,h,false);
        GS.composer.setSize(w,h);
        if(GS.fxaaPass)GS.fxaaPass.uniforms.resolution.value.set(1/(w*GS.PR),1/(h*GS.PR));
      };
      const cards=GS.composer&&!window.__noRender;
      if(cards)resizeCards(448/GS.PR,280/GS.PR);
      try {
        `+start);
      return anchor(code,end,'}finally{if(cards)resizeCards(innerWidth,innerHeight);}\n  '+end);
    }
    // The old single-tap prompt would overwrite the Wasteland title.
    if(id===resolve(src,'input/touch.ts'))
      return anchor(read(id),"const st = document.querySelector('#start span'); if (st) st.textContent = 'Tap to start';","");
    if(id===resolve(src,'weapons/aim.ts'))
      return anchor(read(id),'GAME.scene.add(aimRing);','aimRing.name="aim-reticle"; GAME.scene.add(aimRing);');
    if(id===resolve(src,'fx/skids.ts')){
      // The dry pass supplies its own tyre particles and marks.
      const dust=anchor(read(id),"if (GS.ride === 'buggy' && GAME.car.alive","if (!GS.dryWash && GS.ride === 'buggy' && GAME.car.alive");
      return anchor(dust,"if (GAME.car.alive && GAME.car.depth","if (!GS.dryWash && GAME.car.alive && GAME.car.depth");
    }
    if(id===resolve(src,'world/arena.ts')){
      // Tag only decorative meshes. Obstacles continue to use .visible for
      // collision, boss doors, nest activation and synchronized destruction.
      let code=anchor(read(id),'GAME.scene.add(floor);','floor.name="lair-floor"; GAME.scene.add(floor);');
      for(const obj of ['posts, caps','rocks','pebbles']){
        const call='GAME.scene.add('+obj+');';
        code=anchor(code,call,'for(const prop of ['+obj+']) prop.name="old-scenery"; '+call);
      }
      return code;
    }
    if(id===resolve(src,'net/p2p-room.ts')){
      const code=anchor(read(id),String.raw`/\/car-proto-next\//.test(location.pathname) ? 'car-proto-next-v1' : 'car-proto-rokunin-v1'`,"'car-proto-next2-v1'");
      return test ? code : anchor(code,"'./trystero.js'","'../car-proto-next/trystero.js'");
    }
    if(id===resolve(src,'audio/music.ts') && !test)
      return anchor(read(id),"'assets/rubber_riffs.mp3'","'../car-proto-next/assets/rubber_riffs.mp3'");
    if(changes.has(id))return changes.get(id);
  },
  transformIndexHtml:{
    order:'pre', handler(html){
      html=anchor(html,'<meta name="chubz-build" content="153">','<meta name="chubz-build" content="163">');
      html=anchor(html,"0/5 · 0/5 · 0/5","0/5 · 0/5 · 0/5 · 0/5 · 0/5");
      html=anchor(html,'<title>Car Proto — isometric</title>','<title>CHUBZ • Wasteland — Next 2</title>');
      html=anchor(html,'<h1>CAR PROTO</h1>', '<h1>CHUBZ <span>WASTELAND</span></h1>');
      return html.replace('</head>','<!-- Three.js\n'+license+'-->\n</head>');
    },
  },
};
const plugins=[variant,viteSingleFile({removeViteModuleLoader:true})];
if(test) plugins.push(testSeams(resolve(base,'dev/harness/names.txt')));
mkdirSync(out,{recursive:true});
await build({configFile:false,root:src,publicDir:false,base:'./',plugins,
  build:{outDir:out,emptyOutDir:false,minify:false,target:'esnext',reportCompressedSize:false}});
const page=resolve(out,'index.html');
writeFileSync(page,read(page).replace(/[ \t]+$/gm,''));
if(test){
  copyFileSync(resolve(base,'dev/harness/trystero_shim.js'),resolve(out,'trystero.js'));
  mkdirSync(resolve(out,'assets'),{recursive:true});
  copyFileSync(resolve(base,'assets/rubber_riffs.mp3'),resolve(out,'assets/rubber_riffs.mp3'));
}
