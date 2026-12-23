import {readFile} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {inspectBundle} from './lib.mjs';
const [target, bundle = 'dist'] = process.argv.slice(2);
if (!['staging','production'].includes(target)) throw new Error('Invalid target');
const receipt = JSON.parse(await readFile(`deployments/${target}.json`, 'utf8'));
const meta = await inspectBundle(bundle);
assert.equal(receipt.target, target);
for (const key of ['sha','version','digest']) assert.equal(receipt[key], meta[key]);
const {createApp} = await import(pathToFileURL(resolve(join(bundle, 'src/app.mjs'))));
const server = createApp({...meta, environment:target});
server.listen(0,'127.0.0.1'); await once(server,'listening');
try {
  const base = `http://127.0.0.1:${server.address().port}`;
  const health = await fetch(base + '/health'); assert.equal(health.status,200);
  assert.deepEqual(await health.json(), {status:'ok',version:meta.version,sha:meta.sha,environment:target});
  const task = await fetch(base + '/tasks',{method:'POST',body:JSON.stringify({title:'Smoke test',priority:'low'})});
  assert.equal(task.status,201); const item = await task.json();
  assert.equal((await fetch(base + '/tasks/' + item.id)).status,200);
  assert.equal((await fetch(base + '/tasks/' + item.id,{method:'DELETE'})).status,200);
  console.log(`Smoke test passed for ${target}: ${meta.sha}`);
} finally { await new Promise(resolve => server.close(resolve)); }
