import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const root = 'public/assets';
const hash = (data) => createHash('sha256').update(data).digest('hex');
const assets = JSON.parse(await readFile(new URL('./assets.json', import.meta.url)));
for (const [file, { source, sha256 }] of Object.entries(assets)) {
  const path = join(root, file);
  let bytes;
  try {
    bytes = await readFile(path);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  if (bytes) {
    if (hash(bytes) !== sha256) console.warn('Different local file retained', file);
    continue;
  }
  if (!source) {
    console.warn('Supply your licensed Ferrari GLB at', path);
    continue;
  }
  if (source.startsWith('https:')) {
    const response = await fetch(source);
    if (!response.ok) throw Error(source + ' ' + response.status);
    bytes = new Uint8Array(await response.arrayBuffer());
  } else bytes = await readFile(source);
  if (hash(bytes) !== sha256) throw Error('Unexpected content for ' + file);
  await mkdir(join(path, '..'), { recursive: true });
  await writeFile(path, bytes, { flag: 'wx' });
  console.log('Installed', file);
}
