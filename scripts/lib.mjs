import {createHash} from 'node:crypto';
import {readdir, readFile} from 'node:fs/promises';
import {join} from 'node:path';
export function sha256(value) { return createHash('sha256').update(value).digest('hex'); }
export async function digestTree(root) {
  const hash = createHash('sha256');
  async function walk(dir, prefix = '') {
    const entries = await readdir(dir, {withFileTypes: true});
    entries.sort((a,b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
    for (const e of entries) {
      const path = join(dir, e.name), relative = prefix + e.name;
      if (e.isDirectory()) await walk(path, relative + '/');
      else if (e.isFile()) hash.update(JSON.stringify([relative, sha256(await readFile(path))]) + '\n');
      else throw new Error(`Unsupported file type: ${relative}`);
    }
  }
  await walk(root); return hash.digest('hex');
}
export async function inspectBundle(root) {
  const metadata = JSON.parse(await readFile(join(root, 'release.json'), 'utf8'));
  if (!/^\d+\.\d+\.\d+$/.test(metadata.version) || !/^[a-f0-9]{40}$/.test(metadata.sha)) throw new Error('Invalid release metadata');
  return {...metadata, digest: await digestTree(root)};
}
