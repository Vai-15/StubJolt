import http from 'node:http';
import { randomUUID } from 'node:crypto';
import httpProxy from 'http-proxy';
import { matchRule } from './rules.js';
import { mutate } from './mutate.js';
import { render } from './mock.js';
const MAX = 2 * 1024 * 1024;
const hop = ['connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailer', 'transfer-encoding', 'upgrade'];
export function createProxy({ target, config, traffic }) {
  const upstream = httpProxy.createProxyServer({ target, changeOrigin: true, selfHandleResponse: true, proxyTimeout: 15000 });
  const contexts = new WeakMap();
  upstream.on('error', (error, req) => contexts.get(req)?.fail(error));
  upstream.on('proxyRes', (response, req) => contexts.get(req)?.receive(response));
  const server = http.createServer(async (req, res) => {
    const started = Date.now();
    const entry = { id: randomUUID().slice(0, 8), timestamp: new Date().toISOString(), method: req.method, path: req.url, requestHeaders: req.headers, tags: [] };
    let completed = false;
    const finish = () => { if (completed) return; completed = true; entry.duration = Date.now() - started; traffic.add(entry); };
    res.on('finish', finish);
    res.on('close', () => { if (!completed) { entry.outcome ??= 'Connection closed'; finish(); } });
    const snapshot = config.get();
    const rule = matchRule(snapshot, req.method, new URL(req.url, 'http://localhost').pathname);
    const policy = { ...snapshot.global, ...rule };
    const send = (status, headers, body) => {
      if (res.destroyed) return;
      let data = Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body ?? null));
      headers = { ...headers };
      for (const name of hop) delete headers[name];
      if (policy.malformedJson && String(headers['content-type']).includes('json')) { data = Buffer.from('{"broken":'); entry.tags.push('MALFORMED'); }
      delete headers['content-length'];
      headers['content-length'] = data.length;
      entry.status = status; entry.responseHeaders = headers; entry.responseBody = data.toString('utf8').slice(0, 32768);
      res.writeHead(status, headers); res.end(req.method === 'HEAD' || status === 204 || status === 304 ? undefined : data);
    };
    const fail = error => { entry.error = error.message; send(502, { 'content-type': 'application/json' }, { error: 'Upstream request failed', message: error.message }); };
    try {
      const chunks = []; let size = 0;
      for await (const chunk of req) { size += chunk.length; if (size > MAX) { send(413, { 'content-type': 'application/json' }, { error: 'Request exceeds 2 MB' }); return; } chunks.push(chunk); }
      const body = Buffer.concat(chunks); entry.requestBody = body.toString('utf8').slice(0, 32768);
      const delay = Math.round((policy.delayMs ?? 0) + Math.random() * (policy.jitterMs ?? 0));
      if (delay) { entry.tags.push(`DELAY ${delay}ms`); await new Promise(resolve => setTimeout(resolve, delay)); }
      if (res.destroyed) return;
      if (policy.dropConnection) { entry.tags.push('DROPPED'); req.socket.destroy(); return; }
      if (Math.random() < (policy.errorRate ?? 0)) { entry.tags.push(`CHAOS ${policy.errorStatus ?? 500}`); send(policy.errorStatus ?? 500, { 'content-type': 'application/json' }, policy.errorBody ?? { error: 'Injected by StubJolt' }); return; }
      if (policy.mock) { entry.tags.push('MOCKED'); send(policy.mock.status ?? 200, { 'content-type': 'application/json', ...policy.mock.headers }, render(policy.mock.body)); return; }
      if (!target) { send(502, { 'content-type': 'application/json' }, { error: 'No target configured. Use --target or add a mock rule.' }); return; }
      contexts.set(req, { fail, receive(response) {
        const parts = []; let length = 0;
        response.on('error', fail);
        response.on('data', chunk => { length += chunk.length; if (length > MAX) { response.destroy(Error('Upstream response exceeds 2 MB')); return; } parts.push(chunk); });
        response.on('end', () => {
          try {
            let output = Buffer.concat(parts); const headers = { ...response.headers };
            if (policy.mutate && String(headers['content-type']).includes('json') && !headers['content-encoding']) {
              const json = JSON.parse(output.toString());
              if (json && typeof json === 'object') { output = Buffer.from(JSON.stringify(mutate(json, policy.mutate))); entry.tags.push('MUTATED'); delete headers.etag; delete headers['content-md5']; }
            }
            send(response.statusCode, headers, output);
          } catch (error) { fail(error); }
        });
      } });
      // Replay the captured request body because the incoming stream is already consumed.
      const { Readable } = await import('node:stream');
      req.headers['accept-encoding'] = 'identity';
      upstream.web(req, res, { buffer: Readable.from(body.length ? [body] : []) });
    } catch (error) { fail(error); }
  });
  server.on('close', () => upstream.close());
  return server;
}
