// Keep the shared simulation intact. Give Vite the original module IDs so
// import resolution, graphic overrides and the test harness keep working.
import { cpSync, mkdtempSync, readFileSync, rmSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const patch = fileURLToPath(new URL('gameplay.patch', import.meta.url));
export function gameplay(src) {
  const temp = mkdtempSync(resolve(tmpdir(), 'chubz-'));
  const overlay = new Map();
  try {
    cpSync(src, temp, { recursive: true });
    execFileSync('git', ['apply', '--no-index', '--whitespace=error', patch], { cwd: temp });
    for (const name of readdirSync(temp, {recursive:true})) {
      if (!/\.(js|ts)$/.test(name)) continue;
      const path = resolve(src,name);
      const content = readFileSync(resolve(temp,name),'utf8');
      if (content !== readFileSync(path,'utf8')) overlay.set(path,content);
    }
    return overlay;
  } finally {
    rmSync(temp, {recursive:true,force:true});
  }
}
