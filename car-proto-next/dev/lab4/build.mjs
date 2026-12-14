import { build } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const game = readFileSync(new URL('../../src/index.html', import.meta.url), 'utf8');
const license = readFileSync(new URL('../../node_modules/three/LICENSE',import.meta.url),'utf8');
const font = game.match(/@font-face { font-family: 'Londrina';[^}]+}/)?.[0];
if (!font) throw new Error('CHUBZ display font missing');
await build({
  configFile: false, root, publicDir: false, base: './',
  plugins: [{ name: 'display-font', transformIndexHtml: html => html.replace('/* FONT */',font).replace('</head>',`<!-- Three.js\n${license}-->\n</head>`) },
    viteSingleFile({ removeViteModuleLoader: true })],
  build: { outDir: '../../lab4', emptyOutDir: false, minify: false, target: 'esnext', reportCompressedSize: false }
});
// Keep the generated Three.js sources clean for git diff --check.
const page = new URL('../../lab4/index.html',import.meta.url);
writeFileSync(page,readFileSync(page,'utf8').replace(/[ \t]+$/gm,''));
