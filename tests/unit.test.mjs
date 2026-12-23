import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {validTask} from '@releaseops/policy';
import {createApp} from '../src/app.mjs';
import {memoryStore} from '../src/store.mjs';

test('task validation rejects empty, long and invalid priority', () => {
  assert.equal(validTask({title: 'Build', priority: 'high'}), true);
  for (const task of [null, {}, {title: ' ', priority: 'high'}, {title: 'x'.repeat(121), priority: 'normal'}, {title: 'Build', priority: 'urgent'}]) assert.equal(validTask(task), false);
});
test('memory store round trip', async () => {
  const store = memoryStore();
  assert.equal(await store.ping(), true);
  await store.set('x', {title: 'test'});
  assert.deepEqual(await store.get('x'), {title: 'test'});
  assert.equal(await store.remove('x'), true);
  assert.equal(await store.get('x'), null);
});
test('HTTP health and task lifecycle', async t => {
  const app = createApp({version: '1.2.3', sha: 'abc', environment: 'test'});
  app.listen(0, '127.0.0.1'); await once(app, 'listening');
  t.after(() => new Promise(resolve => app.close(resolve)));
  const base = `http://127.0.0.1:${app.address().port}`;
  assert.deepEqual(await (await fetch(base + '/health')).json(), {status:'ok', version:'1.2.3', sha:'abc', environment:'test'});
  const invalid = await fetch(base + '/tasks', {method:'POST', body:'{"title":"bad"}'});
  assert.equal(invalid.status, 400);
  const created = await fetch(base + '/tasks', {method:'POST', body:JSON.stringify({title:' Ship ', priority:'high'})});
  assert.equal(created.status, 201); const task = await created.json(); assert.equal(task.title, 'Ship');
  assert.deepEqual(await (await fetch(base + '/tasks/' + task.id)).json(), task);
  assert.equal((await fetch(base + '/tasks/' + task.id, {method:'DELETE'})).status, 200);
  assert.equal((await fetch(base + '/tasks/' + task.id)).status, 404);
});
test('unhealthy storage returns 503', async t => {
  const app = createApp({store: {ping: async () => {throw new Error('offline');}}});
  app.listen(0, '127.0.0.1'); await once(app, 'listening');
  t.after(() => new Promise(resolve => app.close(resolve)));
  assert.equal((await fetch(`http://127.0.0.1:${app.address().port}/health`)).status, 503);
});
