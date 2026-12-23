import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {redisStore} from '../src/store.mjs';
import {createApp} from '../src/app.mjs';

test('real Redis persists tasks across independent app instances', async t => {
  const config = {host: process.env.REDIS_HOST || '127.0.0.1', port: process.env.REDIS_PORT || 6379, prefix: `ci:${randomUUID()}:`};
  const store = redisStore(config);
  assert.equal(await store.ping(), true, 'Redis service must be running; no mock fallback');
  async function start() {
    const server = createApp({store: redisStore(config)});
    server.listen(0, '127.0.0.1'); await once(server, 'listening');
    t.after(() => new Promise(resolve => server.close(resolve)));
    return `http://127.0.0.1:${server.address().port}`;
  }
  const a = await start(), b = await start();
  assert.equal((await fetch(a + '/health')).status, 200);
  const response = await fetch(a + '/tasks', {method:'POST', body:JSON.stringify({title:'Zażółć 🚀', priority:'normal'})});
  assert.equal(response.status, 201); const task = await response.json();
  t.after(async () => { await store.remove(task.id); });
  assert.deepEqual(await (await fetch(b + '/tasks/' + task.id)).json(), task);
  assert.equal((await fetch(b + '/tasks/' + task.id, {method:'DELETE'})).status, 200);
  assert.equal((await fetch(a + '/tasks/' + task.id)).status, 404);
});
