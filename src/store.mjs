import net from 'node:net';

// A deliberately small RESP2 client, sufficient for this training app.
export function redisCommand(host, port, ...args) {
  const request = Buffer.concat([Buffer.from(`*${args.length}\r\n`), ...args.flatMap(arg => {
    const bytes = Buffer.from(String(arg));
    return [Buffer.from(`$${bytes.length}\r\n`), bytes, Buffer.from('\r\n')];
  })]);
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({host, port});
    let buffer = Buffer.alloc(0);
    function finish(error, value) { socket.destroy(); if (error) reject(error); else resolve(value); }
    socket.setTimeout(3000, () => finish(new Error('Redis timeout')));
    socket.on('error', error => finish(error));
    socket.on('end', () => finish(new Error('Redis connection ended prematurely')));
    socket.on('connect', () => socket.write(request));
    socket.on('data', chunk => {
      buffer = Buffer.concat([buffer, chunk]);
      const end = buffer.indexOf('\r\n');
      if (end < 0) return;
      const type = String.fromCharCode(buffer[0]);
      const head = buffer.subarray(1, end).toString();
      if (type === '+') return finish(null, head);
      if (type === ':') return finish(null, Number(head));
      if (type === '-') return finish(new Error(`Redis: ${head}`));
      if (type === '$') {
        const length = Number(head);
        if (length === -1) return finish(null, null);
        if (buffer.length >= end + 2 + length + 2) return finish(null, buffer.subarray(end + 2, end + 2 + length).toString());
        return;
      }
      finish(new Error('Unsupported Redis response'));
    });
  });
}

export function memoryStore() {
  const data = new Map();
  return {ping: async () => true, set: async (id, task) => data.set(id, task),
    get: async id => data.get(id) ?? null, remove: async id => data.delete(id)};
}

export function redisStore({host = '127.0.0.1', port = 6379, prefix = 'releaseops:'} = {}) {
  const call = (...args) => redisCommand(host, Number(port), ...args);
  return {
    ping: async () => (await call('PING')) === 'PONG',
    set: async (id, task) => call('SET', prefix + id, JSON.stringify(task)),
    get: async id => JSON.parse(await call('GET', prefix + id)),
    remove: async id => (await call('DEL', prefix + id)) === 1
  };
}
