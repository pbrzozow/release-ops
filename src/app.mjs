import http from 'node:http';
import {randomUUID} from 'node:crypto';
import {validTask} from '@releaseops/policy';
import {memoryStore} from './store.mjs';

function send(res, status, body) {
  res.writeHead(status, {'content-type': 'application/json'});
  res.end(JSON.stringify(body));
}
async function readJson(req) {
  const chunks = []; let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 65536) throw new Error('Body too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}
export function createApp({store = memoryStore(), version = 'dev', sha = 'local', environment = 'local'} = {}) {
  return http.createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    try {
      if (req.method === 'GET' && path === '/health') {
        try {
          if (!await store.ping()) throw new Error('unhealthy');
          return send(res, 200, {status: 'ok', version, sha, environment});
        } catch { return send(res, 503, {status: 'unavailable'}); }
      }
      if (req.method === 'POST' && path === '/tasks') {
        let task;
        try { task = await readJson(req); } catch { return send(res, 400, {error: 'Invalid JSON'}); }
        if (!validTask(task)) return send(res, 400, {error: 'Invalid task'});
        const record = {id: randomUUID(), title: task.title.trim(), priority: task.priority};
        await store.set(record.id, record);
        return send(res, 201, record);
      }
      const match = /^\/tasks\/([a-f0-9-]+)$/.exec(path);
      if (match && req.method === 'GET') {
        const task = await store.get(match[1]);
        return task ? send(res, 200, task) : send(res, 404, {error: 'Not found'});
      }
      if (match && req.method === 'DELETE') {
        const removed = await store.remove(match[1]);
        return send(res, removed ? 200 : 404, removed ? {deleted: true} : {error: 'Not found'});
      }
      return send(res, 404, {error: 'Not found'});
    } catch { return send(res, 503, {error: 'Storage unavailable'}); }
  });
}
