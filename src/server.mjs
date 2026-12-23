import {readFile} from 'node:fs/promises';
import {createApp} from './app.mjs';
import {redisStore, memoryStore} from './store.mjs';
let release = {version: '1.0.0', sha: 'local'};
try { release = JSON.parse(await readFile(new URL('../release.json', import.meta.url), 'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const store = process.env.STORE === 'redis' ? redisStore({host: process.env.REDIS_HOST, port: process.env.REDIS_PORT}) : memoryStore();
const server = createApp({store, ...release, environment: process.env.APP_ENV || 'local'});
server.listen(Number(process.env.PORT || 8080), '0.0.0.0', () => console.log(`ReleaseOps listening on ${server.address().port}`));
