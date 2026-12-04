import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, extname, sep } from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';
import { presets } from './config.js';
const root = fileURLToPath(new URL('../ui/dist/', import.meta.url));
export function createUI({ config, traffic }) {
  const server = http.createServer(async (req, res) => {
    const json = (status, value) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(value)); };
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      // Browser writes must originate from this local dashboard, not arbitrary websites.
      if (req.method === 'POST') {
        if (req.headers.origin && req.headers.origin !== `http://${req.headers.host}`) return json(403, { error: 'Origin rejected' });
        if (!req.headers['content-type']?.startsWith('application/json')) return json(415, { error: 'Use application/json' });
        let raw = ''; for await (const chunk of req) { raw += chunk; if (raw.length > 1024 * 1024) return json(413, { error: 'Config too large' }); }
        const body = JSON.parse(raw);
        if (path === '/_stubjolt/config') return json(200, await config.save(body));
        if (path === '/_stubjolt/preset') {
          if (!Object.hasOwn(presets, body.name)) return json(400, { error: 'Unknown preset' });
          return json(200, await config.save({ ...config.get(), global: presets[body.name] }));
        }
        return json(404, { error: 'Not found' });
      }
      if (req.method !== 'GET') return json(405, { error: 'Method not allowed' });
      if (path === '/_stubjolt/config') return json(200, config.get());
      if (path === '/_stubjolt/traffic') return json(200, traffic.entries);
      const file = resolve(root, '.' + decodeURIComponent(path === '/' ? '/index.html' : path));
      if (!file.startsWith(resolve(root) + sep)) return json(403, { error: 'Forbidden' });
      const data = await readFile(file);
      res.writeHead(200, { 'content-type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' })[extname(file)] ?? 'application/octet-stream' }); res.end(data);
    } catch (error) { json(error.code === 'ENOENT' ? 404 : 400, { error: error.code === 'ENOENT' ? 'Dashboard missing. Run npm run build.' : error.message }); }
  });
  const ws = new WebSocketServer({ noServer: true });
  server.on('upgrade', (req, socket, head) => {
    if (req.url !== '/_stubjolt/ws' || (req.headers.origin && req.headers.origin !== `http://${req.headers.host}`)) return socket.destroy();
    ws.handleUpgrade(req, socket, head, client => ws.emit('connection', client));
  });
  ws.on('connection', client => client.send(JSON.stringify({ type: 'history', entries: traffic.entries })));
  const broadcast = entry => { for (const client of ws.clients) if (client.readyState === WebSocket.OPEN) { if (client.bufferedAmount > 1024 * 1024) client.terminate(); else client.send(JSON.stringify({ type: 'transaction', entry })); } };
  traffic.on('transaction', broadcast);
  // Upgrade sockets are not closed by HTTP closeAllConnections; stop them first.
  server.on('shutdown', () => { for (const client of ws.clients) client.terminate(); });
  server.on('close', () => { traffic.off('transaction', broadcast); ws.close(); });
  return server;
}
