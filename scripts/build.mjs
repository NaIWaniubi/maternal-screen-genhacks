import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = `${root}dist`;
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(`${root}public`, dist, { recursive: true });
await writeFile(`${dist}build-info.json`, JSON.stringify({ project: 'MaternalScreen', builtAt: new Date().toISOString(), offline: true }, null, 2));
console.log('MaternalScreen production build written to dist/');
