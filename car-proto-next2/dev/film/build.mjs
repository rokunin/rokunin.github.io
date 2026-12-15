import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync as file,writeFileSync as write} from 'node:fs';
import {createRequire} from 'node:module';
import {gameplay} from '../overlay.mjs';
const dir=dirname(fileURLToPath(import.meta.url)), base=resolve(dir,'../../../car-proto-next'),src=resolve(base,'src');
const req=createRequire(resolve(base,'package.json'));
const overlay=gameplay(src);
function read(id){return overlay.get(id)??file(id,'utf8')}
function part(code,start,end){
  const a=code.indexOf(start),b=code.indexOf(end,a+start.length);
  if(a<0||b<=a)throw Error('Missing film asset '+start);
  return code.slice(a,b);
}
// Only the art factories are included. No multiplayer, world events or input listeners.
const assets={
  name:'film-art',enforce:'pre',
  load(id){
    if(id===resolve(src,'world/chubziks.ts')){
      const s=read(id);
      return part(s,'import { THREE','  const chubs =')+
       part(s,'  const CART_L','  function cartAdd')+
       part(s,'  const ALTAR_NEED','  // ---- the first phase')+
       'return {cartG,cartBody,chubMats,altars};}';
    }
    if(id===resolve(src,'enemies/swarm.ts')){
      const s=read(id);
      return `import {THREE} from '../three.js';
      import {GS} from '../game/state.ts';
      import {RIG,MINI_KINDS,SW_KINDS} from '../data/index.js';
      export function filmParts(GAME){
        function makeMini(m){} function releaseCargo(){}
        `+part(s,'  const rigWood','  // A positive post')+
        part(s,'  const bombGeo','  function numTex')+
        part(s,'  const FLAT =','  function makeHand()')+
        'return {makeRig,makeHand2D,handPose,bombModel,ART};}';
    }
    if(id===resolve(dir,'../sand.js'))return read(id)+'\nexport {paint}';
    return overlay.get(id);
  },
  transformIndexHtml:{order:'pre',handler(s){
    const fonts=read(resolve(src,'index.html')).match(/@font-face\s*\{[^}]+\}/g).join('\n');
    return s.replace('/*fonts*/',()=>fonts).replace('</head>',()=>'<!-- Three.js\n'+read(resolve(base,'node_modules/three/LICENSE'))+'-->\n</head>');
  }}
};
const out=resolve(dir,'../../film');
await req('vite').build({configFile:false,root:dir,base:'./',publicDir:false,plugins:[assets,req('vite-plugin-singlefile').viteSingleFile({removeViteModuleLoader:true})],build:{target:'esnext',outDir:out,emptyOutDir:false,reportCompressedSize:false}});
const page=resolve(out,'index.html');
write(page,read(page).replace(/^ +(?=\t)/gm,'').replace(/[ \t]+$/gm,''));
