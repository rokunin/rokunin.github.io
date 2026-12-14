// Run from either side of the repository. The original source tree and its
// installed toolchain are inputs only. No copy of the game simulation.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { resolve, dirname } from 'node:path';
import testSeams from '../../car-proto-next/dev/harness/vite-test.js';

const here = dirname(fileURLToPath(import.meta.url));
const base = resolve(here,'../../car-proto-next');
const require = createRequire(resolve(base,'package.json'));
const { build } = require('vite');
const { viteSingleFile } = require('vite-plugin-singlefile');
const test = process.argv[2] === '--test';
const out = test ? resolve(process.argv[3] || '/tmp/chubz-next2-test') : resolve(here,'..');
const src = resolve(base,'src');
const read = f => readFileSync(f,'utf8');
const license = read(resolve(base,'node_modules/three/LICENSE'));
const anchor = (s,a,b) => {
  if(s.split(a).length !== 2) throw Error('Expected exactly one occurrence of '+a);
  return s.replace(a,()=>b);
};
const variant = {
  name:'chubz-next2',
  enforce:'pre',
  resolveId(id,from){
    if(from===resolve(src,'legacy.js') && id==='./render/graphics.ts')return resolve(here,'graphics.js');
    if(from===resolve(src,'render/graphics.ts') && id==='./videoMenu.ts')return resolve(here,'settings.js');
  },
  load(id){
    if(id===resolve(src,'legacy.js')){
      // Install before the lobby snapshots so the cards use the selected style.
      const line='const updateGraphics = createGraphics(GAME, ground, sky, rim, { paint, paint2, metal, glass });';
      const code=anchor(read(id),line,'');
      const marker='// ---------- multiplayer over';
      return anchor(code,marker,line+'\n  '+marker);
    }
    if(id===resolve(src,'net/multiplayer.ts')){
      // The source captures seven lobby thumbnails through the live camera.
      // Use a card-sized buffer even on a 4K or portrait screen.
      const start='(function howTo() {',end='GS.worldRnd = GAME.trueRandom;';
      const feed='if (GAME.altars[0]) shot(c4, GAME.altars[0].x, 2.6, GAME.altars[0].z, 5.5);';
      let code=anchor(read(id),feed,`if (GAME.altars[0]) {
        const a=GAME.altars[0], saved=a.g.visible;
        try { a.g.visible=true; shot(c4,a.x,2.1,a.z,5.5); }
        finally { a.g.visible=saved; }
      }`);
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
  },
  transformIndexHtml:{
    order:'pre', handler(html){
      html=anchor(html,'<meta name="chubz-build" content="153">','<meta name="chubz-build" content="154">');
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
if(test) copyFileSync(resolve(base,'dev/harness/trystero_shim.js'),resolve(out,'trystero.js'));
